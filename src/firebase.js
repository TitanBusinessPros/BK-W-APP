import { getApp, getApps, initializeApp } from 'firebase/app';

// Firebase web configuration identifies the project; it is not an admin credential.
const firebaseConfig = {
  apiKey: 'AIzaSyB8OWuf0cA-V5fZ5l5frzczqBlvcMjLsIU',
  authDomain: 'bk-w-app.firebaseapp.com',
  projectId: 'bk-w-app',
  storageBucket: 'bk-w-app.firebasestorage.app',
  messagingSenderId: '507555934464',
  appId: '1:507555934464:web:24e718fa1a3584ee03c3e5',
  measurementId: 'G-JN4X19WPCP',
};

export const useEmulators = import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';
export const app = getApps().length ? getApp() : initializeApp(useEmulators
  ? { ...firebaseConfig, projectId: 'demo-bk-w-app' }
  : firebaseConfig);

let analyticsPromise;

// Analytics is optional and only runs in browsers that support the SDK.
export function initializeAnalytics() {
  if (typeof window === 'undefined') return Promise.resolve(null);

  analyticsPromise ??= import('firebase/analytics')
    .then(async ({ getAnalytics, isSupported }) =>
      (await isSupported()) ? getAnalytics(app) : null,
    )
    .catch((error) => {
      console.warn('Firebase Analytics could not be initialized.', error);
      return null;
    });

  return analyticsPromise;
}
