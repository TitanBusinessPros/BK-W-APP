import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, connectAuthEmulator,
} from 'firebase/auth';
import { app, useEmulators } from './firebase.js';

export const auth = getAuth(app);
if (useEmulators) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
auth.useDeviceLanguage();
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

export const watchAccount = (callback, onError) => onAuthStateChanged(auth, callback, onError);
export const signInWithGoogle = () => signInWithPopup(auth, provider);
export const logOut = () => signOut(auth);

export function authErrorMessage(error) {
  const messages = {
    'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
    'auth/popup-closed-by-user': 'Sign-in was cancelled. Sign in with Google to continue.',
    'auth/cancelled-popup-request': 'Another sign-in window is already open. Finish signing in there.',
    'auth/unauthorized-domain': 'This site needs to be added to the authorized domains in Firebase Authentication before Google sign-in can work.',
    'auth/operation-not-allowed': 'Google sign-in needs to be enabled in Firebase Authentication for General Managment Restaurant Helper 1.0.',
    'auth/network-request-failed': 'Unable to reach Google sign-in. Check your connection and try again.',
    'auth/account-exists-with-different-credential': 'This email already uses another sign-in method. Use that method to access the account.',
  };
  return messages[error.code] || 'We could not sign you in. Please try again.';
}
