import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from './firebase.js';
import { getLanguage, t } from './i18n.js';

const CACHE_LIMIT = 500;
const MAX_BATCH_CHARS = 3000;

export function translationChunks(text) {
  const chunks = [];
  let remaining = text;
  while (remaining.length > MAX_BATCH_CHARS) {
    let cut = Math.max(remaining.lastIndexOf('\n', MAX_BATCH_CHARS), remaining.lastIndexOf(' ', MAX_BATCH_CHARS), remaining.lastIndexOf('\t', MAX_BATCH_CHARS));
    if (cut < MAX_BATCH_CHARS / 2) cut = MAX_BATCH_CHARS;
    const separator = /\s/u.test(remaining[cut] || '') ? remaining[cut] : '';
    chunks.push({ text: remaining.slice(0, cut), separator });
    remaining = remaining.slice(cut + separator.length);
  }
  if (remaining.trim()) chunks.push({ text: remaining, separator: '' });
  else if (chunks.length) chunks[chunks.length - 1].separator += remaining;
  return chunks;
}

export function createContentTranslator(uid, onChange) {
  const storageKey = `bk-w-app:translations:${uid}`;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { /* Cache is optional. */ }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  const cache = new Map(Object.entries(saved));
  const pending = new Set();
  const inFlight = new Set();
  const failed = new Set();
  let scheduled = false;
  const call = httpsCallable(getFunctions(app, 'us-central1'), 'translateEntries');

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries([...cache].slice(-CACHE_LIMIT)))); } catch { /* Keep the in-memory cache. */ }
  }

  async function request(texts) {
    const { data } = await call({ texts, target: 'es' });
    if (!Array.isArray(data?.translations) || data.translations.length !== texts.length) throw new Error('Invalid translation response.');
    texts.forEach((text, index) => {
      const result = data.translations[index];
      if (typeof result !== 'string' || !result.trim()) throw new Error('Empty translation.');
      cache.delete(text);
      cache.set(text, result);
      failed.delete(text);
    });
    save();
    onChange();
  }

  async function flush() {
    scheduled = false;
    if (getLanguage() !== 'es' || !pending.size) return;
    const batch = [];
    let chars = 0;
    for (const text of pending) {
      if (batch.length === 30 || chars + text.length > MAX_BATCH_CHARS) break;
      batch.push(text);
      chars += text.length;
    }
    batch.forEach((text) => { pending.delete(text); inFlight.add(text); });
    try { await request(batch); }
    catch { batch.forEach((text) => failed.add(text)); onChange(); }
    finally { batch.forEach((text) => inFlight.delete(text)); }
    if (pending.size) queue();
  }

  function queue() {
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(flush);
    }
  }

  function display(text) {
    if (!text || getLanguage() !== 'es') return text || '';
    if (!text.trim()) return text;
    if (text.length > MAX_BATCH_CHARS) return translationChunks(text).map((chunk) => display(chunk.text) + chunk.separator).join('');
    const builtIn = t(text);
    if (builtIn !== text) return builtIn;
    if (cache.has(text)) return cache.get(text);
    if (failed.has(text)) return t('Translation unavailable');
    if (!pending.has(text) && !inFlight.has(text)) { pending.add(text); queue(); }
    return t('Translating...');
  }

  async function translate(text) {
    if (!text || getLanguage() !== 'es') return text || '';
    if (!text.trim()) return text;
    if (text.length > MAX_BATCH_CHARS) {
      let result = '';
      for (const chunk of translationChunks(text)) result += await translate(chunk.text) + chunk.separator;
      return result;
    }
    const builtIn = t(text);
    if (builtIn !== text) return builtIn;
    if (cache.has(text)) return cache.get(text);
    failed.delete(text);
    await request([text]);
    return cache.get(text);
  }

  function retry() {
    failed.clear();
    onChange();
  }

  return { display, translate, retry };
}
