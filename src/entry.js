import { auth, watchAccount, signInWithGoogle, logOut, authErrorMessage } from './auth.js';
import { grantRestaurantAccess } from './restaurant-access.js';
import { t, getLanguage, setLanguage } from './i18n.js';
import { icon, googleIcon, escape } from './view.js';
import { APP_NAME } from './branding.js';
import './style.css';

const root = document.querySelector('#app');
const permitKey = 'bk-w-app:access';
let account = null;
let ready = false;
let busy = false;
let mounted = false;
let message = '';

function clearPermit() { try { sessionStorage.removeItem(permitKey); } catch { /* No persistent permit. */ } }
function hasPermit(user) {
  try {
    const permit = JSON.parse(sessionStorage.getItem(permitKey) || 'null');
    return permit?.uid === user.uid && permit.signInTime === user.metadata.lastSignInTime && permit.until > Date.now();
  } catch { return false; }
}

function renderGate() {
  document.documentElement.lang = getLanguage();
  document.title = `${t('Sign in')} · ${APP_NAME}`;
  root.hidden = false;
  root.innerHTML = `<div class="access-layout"><section class="access-card" aria-labelledby="access-title"><header class="access-header"><a class="brand" href="#" aria-label="${APP_NAME}"><img class="brand-logo" src="${import.meta.env.BASE_URL}images/restaurant-management-emblem.png" alt="" width="72" height="72"><span class="brand-name">${APP_NAME}</span></a><div class="language-toggle" role="group" aria-label="English / Español"><button type="button" data-access-language="en" aria-pressed="${getLanguage() === 'en'}">English</button><button type="button" data-access-language="es" aria-pressed="${getLanguage() === 'es'}">Español</button></div></header><div class="access-copy"><p class="eyebrow">${t('A LITTLE CARE GOES A LONG WAY')}</p><h1 id="access-title">${t(account ? 'One more step' : 'Welcome to {name}', { name: APP_NAME })}</h1><p class="access-description">${t(account ? 'Enter the restaurant password to open your workspace.' : 'Sign in with Google to enter the restaurant workspace.')}</p><div class="access-steps"><span class="${account ? 'complete' : 'current'}">1. ${t('Google sign-in')}</span><span class="${account ? 'current' : ''}">2. ${t('Restaurant password')}</span></div>${account
    ? `<div class="access-person">${icon('check')} <span>${escape(account.displayName || account.email || t('Google account'))}</span></div><form id="access-password-form"><label>${t('Restaurant password')}<input name="password" type="password" autocomplete="current-password" required spellcheck="false" autocapitalize="none" aria-describedby="access-error" ${busy ? 'disabled' : ''}></label><button class="button primary access-submit" type="submit" ${busy ? 'disabled' : ''}>${t(busy ? 'Checking…' : 'Enter app')} ${icon('arrow')}</button></form><button class="text-button access-switch" id="access-sign-out" ${busy ? 'disabled' : ''}>${t('Use a different Google account')}</button>`
    : `<button class="button google-button access-google" id="access-google" ${!ready || busy ? 'disabled' : ''}>${googleIcon} ${t(!ready || busy ? 'Connecting…' : 'Sign in with Google')}</button>`}<p id="access-error" role="alert" ${message ? '' : 'hidden'}>${escape(t(message))}</p></div><p class="access-note">${t('Google sign-in and the restaurant password are required to enter.')}</p></section><aside class="access-art" aria-label="${t('Illustrated restaurant favorites')}"><img src="${import.meta.env.BASE_URL}art/restaurant-spread.webp" alt="${t('Illustrated restaurant favorites')}" width="1200" height="675"><div><p class="eyebrow">${t('READY FOR A GREAT SERVICE')}</p><h2>${t('Good food. A fresh space.')}</h2><p>${t('Keep the restaurant ready for every guest, one thoughtful detail at a time.')}</p></div></aside></div>`;
  root.querySelectorAll('[data-access-language]').forEach((button) => button.addEventListener('click', () => {
    setLanguage(button.dataset.accessLanguage);
    auth.languageCode = getLanguage();
    renderGate();
  }));
  root.querySelector('#access-google')?.addEventListener('click', async () => {
    busy = true; message = '';
    const request = signInWithGoogle();
    renderGate();
    try { await request; } catch (error) { message = authErrorMessage(error); }
    finally { busy = false; if (!mounted) renderGate(); }
  });
  root.querySelector('#access-sign-out')?.addEventListener('click', async () => {
    clearPermit();
    try { await logOut(); } catch { message = 'We could not sign you out. Please try again.'; renderGate(); }
  });
  root.querySelector('#access-password-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !account) return;
    const user = account;
    const value = event.currentTarget.elements.password.value;
    busy = true; message = '';
    renderGate();
    try {
      const expiresAt = await grantRestaurantAccess(value);
      if (auth.currentUser?.uid !== user.uid) return;
      try { sessionStorage.setItem(permitKey, JSON.stringify({ uid: user.uid, signInTime: user.metadata.lastSignInTime, until: expiresAt - 60_000 })); } catch { /* This tab can still open without session storage. */ }
      await enterApp();
    } catch (error) {
      message = error.code === 'functions/permission-denied' ? 'Incorrect password. Try again.' : 'Restaurant access is unavailable. Please try again.';
    } finally {
      busy = false;
      if (!mounted) { renderGate(); root.querySelector('[name="password"]')?.focus(); }
    }
  });
}

async function enterApp() {
  if (mounted || !account || auth.currentUser?.uid !== account.uid) return;
  mounted = true;
  try { await import('./main.js'); }
  catch (error) {
    mounted = false;
    clearPermit();
    message = 'The workspace could not open. Please refresh and try again.';
    renderGate();
    console.error('Workspace initialization failed.', error);
  }
}

renderGate();
watchAccount((user) => {
  const validUser = user?.providerData.some((provider) => provider.providerId === 'google.com') ? user : null;
  if (mounted && validUser?.uid !== account?.uid) {
    clearPermit();
    root.hidden = true;
    window.location.reload();
    return;
  }
  if (validUser?.uid !== account?.uid) { busy = false; message = ''; }
  account = validUser;
  ready = true;
  if (!account) clearPermit();
  if (account && hasPermit(account)) void enterApp();
  else if (!mounted) renderGate();
}, () => {
  clearPermit();
  if (mounted) { root.hidden = true; window.location.reload(); return; }
  account = null;
  busy = false;
  ready = true;
  message = 'Sign-in is unavailable. Please check your connection and try again.';
  renderGate();
});
