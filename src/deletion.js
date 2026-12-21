// A per-action confirmation safeguard for the device checklist, not a server credential.
const CODE_DIGEST = '069170cf54b2e58a1057173196abf680efbeb5863deb2b59cbfe61f5faa735e6';
const APP_PASSWORD_DIGEST = '55d7b4f5907b8ec578534d352926c923f99ebe59617112d20c9b8093acbc4f8c';

async function verifyCode(value, expectedDigest) {
  if (typeof value !== 'string') return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') === expectedDigest;
}

export function verifyDeletionCode(value) { return verifyCode(value, CODE_DIGEST); }
export function verifyAppPassword(value) { return verifyCode(value, APP_PASSWORD_DIGEST); }
