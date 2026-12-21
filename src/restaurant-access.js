import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { app, useEmulators } from './firebase.js';

const functions = getFunctions(app, 'us-central1');
if (useEmulators) connectFunctionsEmulator(functions, '127.0.0.1', 5001);
const enterRestaurant = httpsCallable(functions, 'enterRestaurant');

export async function grantRestaurantAccess(password) {
  const response = await enterRestaurant({ password });
  if (!Number.isFinite(response.data?.expiresAt)) throw new Error('Restaurant access failed.');
  return response.data.expiresAt;
}
