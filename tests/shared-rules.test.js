import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential, signOut } from 'firebase/auth';

const projectId = 'demo-bk-w-app';
const app = initializeApp({ apiKey: 'fake-test-key', projectId, authDomain: `${projectId}.firebaseapp.com` });
const auth = getAuth(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const base = `http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents/restaurants/main/problems`;

async function googleToken(email) {
  const credential = GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: 'Test User' }));
  const { user } = await signInWithCredential(auth, credential);
  return user.getIdToken();
}

async function call(path = '', token, method = 'GET', data) {
  return fetch(base + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  });
}

test('only the verified owner can edit shared problems; Google viewers can read', { timeout: 20000 }, async () => {
  assert.equal((await call()).status, 403);
  const id = `rules-${Date.now()}`;
  const problem = { fields: {
    id: { stringValue: id }, title: { stringValue: 'Shared rule check' }, description: { stringValue: '' },
    reportedAt: { integerValue: '1' }, reportedBy: { stringValue: 'Owner' },
  } };
  const owner = await googleToken('titanbusinesspros@gmail.com');
  assert.equal((await call('', owner)).status, 200);
  assert.equal((await call(`/${id}`, owner, 'PATCH', problem)).status, 200);
  const viewer = await googleToken(`viewer-${Date.now()}@example.test`);
  assert.equal((await call('', viewer)).status, 200);
  assert.equal((await call(`/${id}`, viewer, 'PATCH', problem)).status, 403);
  await signOut(auth);
});
