import { useState, useRef, useEffect, type FormEvent } from 'react';
import type { ChatMessage, VoiceState, ConnectionStatus, Channel } from '../types';
import { sendChat, subscribeChannelEvents } from '../services/api';
import { transcribeAudio, synthesizeSpeech, playAudio } from '../services/voice';
import '../styles/chat.css';

const QUICK_ACTIONS = [
  { icon: '🌡', label: 'Температура', prompt: 'Какова температура в storage_room?' },
  { icon: '📖', label: 'Спросить Вики', prompt: '' },
  { icon: '📂', label: 'Документы', prompt: '' },
  { icon: '🔦', label: 'Реле', prompt: 'Включи свет в storage_room' },
  { icon: '💡', label: 'Возможности', prompt: 'Кратко объясни, что умеет Bunker AI в офлайн-режиме.' },
];

interface ChatPageProps {
  connectionStatus: ConnectionStatus;
  voiceEnabled: boolean;
  channels: Channel[];
  activeChannelId: string;
  messagesByChannel: Record<string, ChatMessage[]>;
  onSwitchChannel: (channelId: string) => void | Promise<void>;
  onCreateChannel: (title: string, continueFromChannelId?: string) => void | Promise<void>;
  onAppendMessage: (channelId: string, message: ChatMessage) => void;
  onReloadChannel: (channelId: string) => Promise<void>;
}

function buildWelcomeMessage(channelTitle: string): ChatMessage {
  return {
    id: `system-welcome-${channelTitle}`,
    sender: 'system',
    text: `Канал "${channelTitle}" активен. Свежая история локальна, а релевантный контекст пользователя доступен в гибридном режиме.`,
    timestamp: 0,
  };
}

function buildChatMessage(sender: ChatMessage['sender'], text: string): ChatMessage {
  const timestamp = new Date().getTime();
  const random = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
  return { id: `${random}-${sender}`, sender, text, timestamp };
}

export default function ChatPage({
  connectionStatus,
  voiceEnabled,
  channels,
  activeChannelId,
  messagesByChannel,
  onSwitchChannel,
  onCreateChannel,
  onAppendMessage,
  onReloadChannel,
}: ChatPageProps) {
  const [input, setInput] = useState('');
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mounted = useRef(false);
  const activeChannel = channels.find((c) => c.id === activeChannelId) || channels[0];
  const messages = messagesByChannel[activeChannelId] || (activeChannel ? [buildWelcomeMessage(activeChannel.title)] : []);
  const messageCount = messages.length;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChannelId, messageCount]);

  useEffect(() => {
    if (connectionStatus !== 'connected' || !activeChannelId) return;
    return subscribeChannelEvents(activeChannelId, (message) => {
      onAppendMessage(activeChannelId, message);
    });
  }, [activeChannelId, connectionStatus, onAppendMessage]);

  const addMessage = (sender: ChatMessage['sender'], text: string) => {
    onAppendMessage(activeChannelId, buildChatMessage(sender, text));
  };

  async function submitPrompt(prompt: string) {
    const trimmed = prompt.trim();
    if (!trimmed || !activeChannelId || isSending || connectionStatus !== 'connected') return;

    addMessage('user', trimmed);
    setInput('');
    setIsSending(true);
    setVoiceState('thinking');

    try {
      const response = await sendChat(trimmed, activeChannelId);
      if (!mounted.current) return;
      addMessage('agent', response);
      await onReloadChannel(activeChannelId);

      if (voiceEnabled && mounted.current) {
        setVoiceState('speaking');
        try {
          const audioBytes = await synthesizeSpeech(response);
          await playAudio(audioBytes);
        } catch {
          // TTS failure is non-critical
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка запроса';
      if (mounted.current) addMessage('system', `Ошибка: ${msg}`);
    } finally {
      setIsSending(false);
      setVoiceState('idle');
    }
  }

  async function startRecording() {
    if (voiceState !== 'idle' || isSending) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        if (!mounted.current) return;

        setVoiceState('transcribing');
        try {
          const text = await transcribeAudio(blob);
          if (!mounted.current) return;
          setInput(text);
          await submitPrompt(text);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Ошибка распознавания';
          addMessage('system', `Ошибка voice: ${msg}`);
          setVoiceState('idle');
        }
      };

      recorder.start();
      setVoiceState('listening');
    } catch {
      addMessage('system', 'Не удалось получить доступ к микрофону.');
    }
  }

  function stopRecording() {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void submitPrompt(input);
  }

  function onQuickAction(action: (typeof QUICK_ACTIONS)[number]) {
    if (action.prompt) {
      void submitPrompt(action.prompt);
    }
  }

  function onCreateChannelClick() {
    const title = window.prompt('Название канала');
    if (!title || !title.trim()) return;
    const continueCurrent = window.confirm('Продолжить в новом канале текущую задачу и перенести её контекст?');
    void Promise.resolve(onCreateChannel(title.trim(), continueCurrent ? activeChannelId : undefined)).catch((error) => {
      const message = error instanceof Error ? error.message : 'Не удалось создать канал';
      addMessage('system', `Ошибка создания канала: ${message}`);
    });
  }

  function voiceStateLabel(): string {
    switch (voiceState) {
      case 'listening': return '🎙 Слушаю...';
      case 'transcribing': return '✍️ Распознаю...';
      case 'thinking': return '🧠 Думаю...';
      case 'speaking': return '🔊 Говорю...';
      default: return '';
    }
  }

  return (
    <div className="chat-page">
      {/* Voice state indicator */}
      <div className={`voice-state ${voiceState === 'idle' ? 'hidden' : ''}`}>
        {voiceStateLabel()}
      </div>

      {/* Messages */}
      <div className="channel-strip">
        {channels.map((channel) => (
          <button
            key={channel.id}
            className={`channel-chip ${channel.id === activeChannelId ? 'active' : ''}`}
            onClick={() => void onSwitchChannel(channel.id)}
          >
            {channel.title}
          </button>
        ))}
        <button className="channel-chip add" onClick={onCreateChannelClick}>+ Канал</button>
      </div>

      <div className="chat-messages scrollable">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-bubble ${msg.sender} animate-in`}>
            {msg.text}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Actions */}
      <div className="quick-actions">
        {QUICK_ACTIONS.map((action) => (
          <button
            key={action.label}
            className="quick-action-chip"
            onClick={() => onQuickAction(action)}
            disabled={isSending || connectionStatus !== 'connected' || !action.prompt}
          >
            <span className="qa-icon">{action.icon}</span>
            {action.label}
          </button>
        ))}
      </div>

      {/* Input area */}
      <form className="chat-input-area" onSubmit={onSubmit}>
        <button
          type="button"
          className={`mic-button ${voiceState === 'listening' ? 'recording' : ''}`}
          onClick={() => {
            if (voiceState === 'listening') {
              stopRecording();
            } else {
              void startRecording();
            }
          }}
          disabled={isSending || connectionStatus !== 'connected'}
        >
          {voiceState === 'listening' ? '⏹' : '🎙'}
        </button>

        <input
          className="input"
          type="text"
          placeholder="Введите сообщение..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isSending}
        />

        <button
          type="submit"
          className="send-button"
          disabled={!input.trim() || isSending || connectionStatus !== 'connected'}
        >
          ↑
        </button>
      </form>
    </div>
  );
}
