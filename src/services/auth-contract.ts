export type AuthBootstrap = {
  bootstrapRequired: boolean;
  bootstrapTokenRequired: boolean;
  inviteRequired: boolean;
  registrationOpen: boolean;
};

export function authBootstrap(value: unknown): AuthBootstrap {
  if (!value || typeof value !== 'object' || !('bootstrap_required' in value) ||
      typeof value.bootstrap_required !== 'boolean') {
    throw new Error('Шлюз вернул неизвестный формат настроек входа.');
  }
  return {
    bootstrapRequired: value.bootstrap_required,
    bootstrapTokenRequired: 'bootstrap_token_required' in value && value.bootstrap_token_required === true,
    inviteRequired: 'invite_required' in value && value.invite_required === true,
    registrationOpen: 'registration_open' in value && value.registration_open === true,
  };
}

export function registrationCredential(bootstrap: AuthBootstrap, code: string): Record<string, string> {
  if (bootstrap.bootstrapRequired) {
    if (!bootstrap.bootstrapTokenRequired) return {};
    if (!code.trim()) throw new Error('Введите установочный код с узла Bunker AI.');
    return { bootstrap_token: code.trim() };
  }
  if (bootstrap.inviteRequired || !bootstrap.registrationOpen) {
    if (!code.trim()) throw new Error('Введите код приглашения.');
    return { invite_code: inviteCode(code) };
  }
  return {};
}

/** A code as the node knows it, however a person has typed it. */
export function inviteCode(typed: string): string {
  const upper = typed.trim().toUpperCase();
  const plain = upper.replace(/[\s-]/g, '');
  return /^[0-9A-Z]{12}$/.test(plain) ? plain.replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3') : upper;
}

export type Invite = { code: string; expiresAt: Date };

export function parseInvite(value: unknown): Invite {
  const invite = value as { invite_code?: unknown; expires_at?: unknown; role?: unknown } | null;
  const expiresAt = new Date(typeof invite?.expires_at === 'string' ? invite.expires_at : NaN);
  if (typeof invite?.invite_code !== 'string' || !invite.invite_code || invite.role !== 'user' || Number.isNaN(expiresAt.getTime())) {
    throw new Error('Узел вернул неизвестный формат приглашения.');
  }
  return { code: invite.invite_code, expiresAt };
}

/** What the invited person needs; no node address, the app finds it by itself. */
export function inviteText(invite: Invite, node: string): string {
  const until = invite.expiresAt.toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return `Приглашение в ${node}\n\n1. Подключите телефон к той же сети Wi-Fi, что и узел.\n`
    + `2. Откройте приложение Bunker AI и нажмите «У меня есть приглашение».\n3. Введите код: ${invite.code}\n\n`
    + `Код одноразовый, действует до ${until}.`;
}

const REFUSALS: Record<string, string> = {
  invalid_credentials: 'Неверный логин или пароль.',
  login_rate_limited: 'Слишком много попыток. Попробуйте через 10 минут.',
  register_rate_limited: 'Слишком много попыток. Попробуйте через 10 минут.',
  invite_required: 'Код приглашения неверный, уже использован или устарел. Попросите новый.',
  bootstrap_token_required: 'Установочный код не подошёл. Проверьте его на узле.',
  username_taken: 'Этот логин уже занят. Выберите другой.',
  invalid_username: 'Такой логин не подходит. Используйте латинские буквы и цифры.',
  invalid_password: 'Такой пароль не подходит. Нужно не меньше 10 символов.',
  admin_required: 'Приглашать может только администратор.',
  invalid_session: 'Сессия закончилась. Войдите заново.',
  auth_busy: 'Узел занят. Попробуйте ещё раз через несколько секунд.',
  node_starting: 'Узел ещё запускается. Попробуйте через минуту.',
};

export function refusalText(payload: unknown, status: number): string {
  const { error, message } = (payload ?? {}) as { error?: unknown; message?: unknown };
  if (typeof error === 'string' && Object.hasOwn(REFUSALS, error)) return REFUSALS[error];
  return typeof message === 'string' && message ? message : `Узел отказал (HTTP ${status}).`;
}
