const STORAGE_KEY_PREFIX = 'pending_partner_application:';

export function getPartnerApplicationPending(userId: string): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`) === 'true';
}

export function setPartnerApplicationPending(userId: string, pending: boolean): void {
  if (typeof window === 'undefined') return;

  const key = `${STORAGE_KEY_PREFIX}${userId}`;
  if (pending) {
    window.localStorage.setItem(key, 'true');
  } else {
    window.localStorage.removeItem(key);
  }
}
