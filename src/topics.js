export function validateTopic(topic) {
  return typeof topic.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(topic.id)
    && typeof topic.title === 'string' && topic.title.trim().length > 0 && topic.title.length <= 120
    && typeof topic.body === 'string' && topic.body.length <= 3000
    && (topic.category === undefined || ['team-morale', 'future-promotions'].includes(topic.category))
    && Number.isSafeInteger(topic.createdAt) && topic.createdAt >= 0;
}

export function visibleTopics(records = {}) {
  return Object.values(records).filter((topic) => topic && !topic.deleted && validateTopic(topic))
    .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}
