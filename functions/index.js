const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { v2 } = require('@google-cloud/translate');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { createHash, timingSafeEqual } = require('node:crypto');
const { defineSecret } = require('firebase-functions/params');

initializeApp();
const restaurantPassword = defineSecret('RESTAURANT_PASSWORD');
const translator = new v2.Translate();

exports.enterRestaurant = onCall({ region: 'us-central1', maxInstances: 5, secrets: [restaurantPassword] }, async (request) => {
  if (!request.auth || request.auth.token.firebase?.sign_in_provider !== 'google.com') {
    throw new HttpsError('unauthenticated', 'Sign in with Google first.');
  }
  const supplied = request.data?.password;
  if (typeof supplied !== 'string' || supplied.length > 128) throw new HttpsError('invalid-argument', 'Enter the restaurant password.');
  const expected = restaurantPassword.value();
  if (!expected) throw new HttpsError('unavailable', 'Restaurant access is unavailable.');
  const digest = (value) => createHash('sha256').update(value).digest();
  if (!timingSafeEqual(digest(supplied), digest(expected))) throw new HttpsError('permission-denied', 'Incorrect password.');
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  await getFirestore().collection('restaurantGrants').doc(request.auth.uid).set({ expiresAt: new Date(expiresAt) });
  return { expiresAt };
});

function cacheId(target, text) {
  return createHash('sha256').update(target).update('\0').update(text).digest('hex');
}

async function translateWithCache(texts, target, database = getFirestore(), provider = translator) {
  const cache = database.collection('translationCache');
  const entries = [...new Map(texts.map((text) => {
    const id = cacheId(target, text);
    return [id, { id, text, ref: cache.doc(id) }];
  })).values()];
  const snapshots = await database.getAll(...entries.map((entry) => entry.ref));
  const translations = new Map();
  const missing = [];
  snapshots.forEach((snapshot, index) => {
    const translatedText = snapshot.data()?.translatedText;
    if (typeof translatedText === 'string' && translatedText.trim()) translations.set(entries[index].id, translatedText);
    else missing.push(entries[index]);
  });
  if (missing.length) {
    const [translated] = await provider.translate(missing.map((entry) => entry.text), { to: target, format: 'text' });
    const results = Array.isArray(translated) ? translated : [translated];
    if (results.length !== missing.length || results.some((value) => typeof value !== 'string' || !value.trim())) {
      throw new Error('Unexpected translation response.');
    }
    const batch = database.batch();
    missing.forEach((entry, index) => {
      translations.set(entry.id, results[index]);
      batch.set(entry.ref, { target, translatedText: results[index], updatedAt: FieldValue.serverTimestamp() });
    });
    await batch.commit();
  }
  return texts.map((text) => translations.get(cacheId(target, text)));
}

exports.translateWithCache = translateWithCache;

exports.translateEntries = onCall({ region: 'us-central1', maxInstances: 5 }, async (request) => {
  if (!request.auth || request.auth.token.firebase?.sign_in_provider !== 'google.com') {
    throw new HttpsError('unauthenticated', 'Sign in with Google to translate entries.');
  }
  const { texts, target } = request.data || {};
  if (!['es', 'en'].includes(target) || !Array.isArray(texts) || texts.length < 1 || texts.length > 30
    || texts.some((value) => typeof value !== 'string' || !value.trim() || value.length > 3000)
    || texts.reduce((total, value) => total + value.length, 0) > 3000) {
    throw new HttpsError('invalid-argument', 'Invalid translation request.');
  }
  try {
    return { translations: await translateWithCache(texts, target) };
  } catch (error) {
    console.error('Translation failed:', error);
    throw new HttpsError('unavailable', 'Translation is temporarily unavailable.');
  }
});
