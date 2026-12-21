export const PLAN_WORD_LIMIT = 2000;
export const countWords = (text) => (text.trim().match(/\S+/gu) || []).length;

export function validateTopic(topic) {
  const category = topic.category || 'team-morale';
  return typeof topic.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(topic.id)
    && typeof topic.title === 'string' && topic.title.trim().length > 0 && topic.title.length <= 120
    && typeof topic.body === 'string' && topic.body.length <= (category === 'restaurant-future-plans' ? 100000 : 3000)
    && (category !== 'restaurant-future-plans' || countWords(topic.body) <= PLAN_WORD_LIMIT)
    && ['team-morale', 'future-promotions', 'restaurant-future-plans'].includes(category)
    && Number.isSafeInteger(topic.createdAt) && topic.createdAt >= 0;
}

export function visibleTopics(records = {}) {
  return Object.values(records).filter((topic) => topic && !topic.deleted && validateTopic(topic))
    .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}
