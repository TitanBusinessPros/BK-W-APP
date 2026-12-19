// Register future restaurant categories here and give each its own matching panel.
export const CATEGORIES = [
  { id: 'dining-room', label: 'Dining room', icon: 'grid' },
  { id: 'back-of-house', label: 'Back of house', icon: 'coffee' },
  { id: 'problems', label: 'Current known problems', icon: 'alert' },
  { id: 'customer-service-goals', label: 'Customer Service Goals', icon: 'check' },
  { id: 'team-morale', label: 'Team Morale', icon: 'sparkles' },
  { id: 'future-promotions', label: 'Future Promotions', icon: 'sparkles' },
];

export function categoryFromHash(hash) {
  const id = hash.replace(/^#/, '');
  return CATEGORIES.find((category) => category.id === id) || CATEGORIES[0];
}
