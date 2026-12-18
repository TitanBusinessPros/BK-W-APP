// A per-action confirmation safeguard for the device checklist, not a server credential.
const CODE_DIGEST = '55d7b4f5907b8ec578534d352926c923f99ebe59617112d20c9b8093acbc4f8c';

export async function verifyDeletionCode(value) {
  if (typeof value !== 'string') return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') === CODE_DIGEST;
}
