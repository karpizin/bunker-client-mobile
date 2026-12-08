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
    return { invite_code: code.trim() };
  }
  return {};
}
