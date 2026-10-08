// BunkerAI Mobile — Voice pipeline service (Whisper STT + Piper TTS)

import { authenticatedHeaders } from './api';

let voiceGateway = '';

export function setVoiceEndpoints(host: string, gatewayPort: number) {
  voiceGateway = `http://${host}:${gatewayPort}`;
}

/**
 * Transcribe audio blob via Whisper server.
 * Returns recognized text.
 */
export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  const formData = new FormData();

  // Convert to WAV if possible, otherwise send as-is
  const file = new File([audioBlob], 'voice-input.wav', {
    type: audioBlob.type || 'audio/wav',
  });
  formData.append('file', file);

  const res = await fetch(`${voiceGateway}/api/voice/transcribe`, {
    method: 'POST',
    headers: authenticatedHeaders(),
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Transcription failed: ${res.status}`);

  const text = data.text?.trim();
  if (!text) throw new Error('Whisper returned empty transcription');
  return text;
}

/**
 * Synthesize speech from text via Piper server.
 * Returns audio as ArrayBuffer (WAV).
 */
export async function synthesizeSpeech(text: string): Promise<ArrayBuffer> {
  const res = await fetch(`${voiceGateway}/api/voice/speak`, {
    method: 'POST',
    headers: authenticatedHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error || `TTS failed: ${res.status}`);
  }

  return res.arrayBuffer();
}

/**
 * Play WAV audio data.
 */
export async function playAudio(audioBytes: ArrayBuffer): Promise<void> {
  const blob = new Blob([audioBytes], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const audio = new Audio(url);
    audio.onended = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Audio playback failed'));
    };
    audio.play().catch(reject);
  });
}
