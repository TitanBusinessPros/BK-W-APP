export const EDITOR_EMAIL = 'titanbusinesspros@gmail.com';

export function canEditRestaurant(user) {
  return !!user && user.email?.toLowerCase() === EDITOR_EMAIL
    && user.emailVerified === true
    && user.providerData?.some((provider) => provider.providerId === 'google.com');
}
