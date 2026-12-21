// A per-action confirmation safeguard for the device checklist, not a server credential.
const CODE_DIGEST = '069170cf54b2e58a1057173196abf680efbeb5863deb2b59cbfe61f5faa735e6';

async function verifyCode(value, expectedDigest) {
  if (typeof value !== 'string') return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') === expectedDigest;
}

export function verifyDeletionCode(value) { return verifyCode(value, CODE_DIGEST); }
