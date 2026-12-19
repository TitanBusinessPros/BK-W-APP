const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { v2 } = require('@google-cloud/translate');

const translator = new v2.Translate();

exports.translateEntries = onCall({ region: 'us-central1', maxInstances: 5 }, async (request) => {
  if (!request.auth || request.auth.token.firebase?.sign_in_provider !== 'google.com') {
    throw new HttpsError('unauthenticated', 'Sign in with Google to translate entries.');
  }
  const { texts, target } = request.data || {};
  if (!['es', 'en'].includes(target) || !Array.isArray(texts) || texts.length < 1 || texts.length > 30
    || texts.some((value) => typeof value !== 'string' || !value.trim() || value.length > 1000)
    || texts.reduce((total, value) => total + value.length, 0) > 3000) {
    throw new HttpsError('invalid-argument', 'Invalid translation request.');
  }
  try {
    const [translated] = await translator.translate(texts, { to: target, format: 'text' });
    const result = Array.isArray(translated) ? translated : [translated];
    if (result.length !== texts.length || result.some((value) => typeof value !== 'string')) {
      throw new Error('Unexpected translation response.');
    }
    return { translations: result };
  } catch (error) {
    console.error('Translation failed:', error);
    throw new HttpsError('unavailable', 'Translation is temporarily unavailable.');
  }
});
