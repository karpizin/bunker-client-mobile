import { useState } from 'react';
import { Share } from '@capacitor/share';

import { createInvite } from '../services/auth';
import { inviteText, type Invite } from '../services/auth-contract';

/** Lets the administrator add a person. The code is shown once and never stored. */
export default function InviteCard({ node }: { node: string }) {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function create() {
    setBusy(true);
    setError('');
    try {
      setInvite(await createInvite());
    } catch (failure) {
      setError(failure instanceof TypeError || !(failure instanceof Error)
        ? 'Не удалось связаться с узлом. Проверьте Wi-Fi.'
        : failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function send(created: Invite) {
    // Closing the system's list of apps is reported as an error too.
    await Share.share({ text: inviteText(created, node) }).catch(() => {});
  }

  return (
    <div className="glass-card" style={{ marginBottom: 12 }}>
      <div className="status-label" style={{ marginBottom: 12, fontSize: 12, letterSpacing: '0.06em' }}>ЛЮДИ</div>
      {invite && (
        <div role="status">
          <div className="invite-code">{invite.code}</div>
          <p className="invite-note">
            Код для одного человека, действует до {invite.expiresAt.toLocaleString('ru-RU', {
              day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
            })}. Его можно продиктовать: в приложении нужно нажать «У меня есть приглашение».
            Когда вы уйдёте с этого экрана, код больше не покажется.
          </p>
          <button type="button" className="btn btn-primary" style={{ width: '100%', marginBottom: 8 }}
            onClick={() => void send(invite)}>Отправить</button>
        </div>
      )}
      {error && <div className="mobile-auth-error" role="alert" style={{ marginBottom: 8 }}>{error}</div>}
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void create()}>
        {busy ? 'Создаём…' : invite ? 'Ещё одно приглашение' : 'Пригласить человека'}
      </button>
    </div>
  );
}
