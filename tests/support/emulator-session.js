import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from '../../src/auth.js';
import { app, useEmulators } from '../../src/firebase.js';

export async function signInTestUser(email) {
  if (!useEmulators || app.options.projectId !== 'demo-bk-w-app') throw new Error('Test identities may only use Firebase emulators.');
  if (auth.currentUser?.email === email) return auth.currentUser.uid;
  const credential = GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name: 'Test Cleaner' }));
  return (await signInWithCredential(auth, credential)).user.uid;
}
