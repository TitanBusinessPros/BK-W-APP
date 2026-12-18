export function validateProblem(problem) {
  return typeof problem.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(problem.id)
    && typeof problem.title === 'string' && problem.title.trim().length > 0 && problem.title.length <= 100
    && typeof problem.description === 'string' && problem.description.length <= 300
    && Number.isSafeInteger(problem.reportedAt) && problem.reportedAt >= 0
    && typeof problem.reportedBy === 'string' && problem.reportedBy.length <= 100;
}

export function visibleProblems(records = {}) {
  return Object.values(records).filter((problem) => problem && !problem.deleted && validateProblem(problem))
    .sort((a, b) => b.reportedAt - a.reportedAt || a.id.localeCompare(b.id));
}
