export function validateProblem(problem) {
  return typeof problem.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(problem.id)
    && typeof problem.title === 'string' && problem.title.trim().length > 0 && problem.title.length <= 100
    && typeof problem.description === 'string' && problem.description.length <= 300
    && Number.isSafeInteger(problem.reportedAt) && problem.reportedAt >= 0
    && typeof problem.reportedBy === 'string' && problem.reportedBy.length <= 100
    && (problem.solution === undefined || typeof problem.solution === 'string' && problem.solution.length <= 1000)
    && (problem.solutionBy === undefined || typeof problem.solutionBy === 'string' && problem.solutionBy.length <= 100)
    && (problem.solutionAt === undefined || Number.isSafeInteger(problem.solutionAt) && problem.solutionAt >= 0)
    && (problem.status === undefined || ['open', 'resolved'].includes(problem.status))
    && (problem.status !== 'resolved' || !!problem.solution?.trim());
}

export function visibleProblems(records = {}) {
  return Object.values(records).filter((problem) => problem && !problem.deleted && validateProblem(problem))
    .sort((a, b) => b.reportedAt - a.reportedAt || a.id.localeCompare(b.id));
}
