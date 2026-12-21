import test from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_TASKS, isDue, moveDate, localDate, parseDate, progress, validateTask, completionId, visibleTasks } from '../src/schedule.js';
import { verifyAppPassword, verifyDeletionCode } from '../src/deletion.js';
import { validateProblem, visibleProblems } from '../src/problems.js';
import { countWords, validateTopic, PLAN_WORD_LIMIT } from '../src/topics.js';

test('daily tasks repeat, while weekly tasks only count on their scheduled weekday', () => {
  assert.equal(STARTER_TASKS.filter((task) => isDue(task, '2026-12-21')).length, 14);
  assert.equal(STARTER_TASKS.filter((task) => isDue(task, '2026-12-22')).length, 11);
  const task = { frequency: 'weekly', weekday: 4, startsOn: '2026-12-17' };
  assert.equal(isDue(task, '2026-12-10'), false);
  assert.equal(isDue(task, '2026-12-17'), true);
  assert.equal(isDue(task, '2026-12-18'), false);
});

test('date navigation preserves civil dates across month, year, and daylight-saving boundaries', () => {
  assert.equal(moveDate('2026-12-31', 1), '2027-01-01');
  assert.equal(moveDate('2028-03-01', -1), '2028-02-29');
  assert.equal(moveDate('2026-03-08', 1), '2026-03-09');
  assert.equal(localDate(parseDate('2026-12-17')), '2026-12-17');
});

test('progress excludes tasks that are not due and treats unchecked records as incomplete', () => {
  const tasks = [{ id: 'a' }, { id: 'b' }];
  assert.deepEqual(progress(tasks, { a: { completed: true }, b: { completed: false }, other: { completed: true } }), { total: 2, done: 1, remaining: 1, percent: 50 });
  assert.deepEqual(progress([], {}), { total: 0, done: 0, remaining: 0, percent: 0 });
});

test('custom tasks reject invalid or unbounded input', () => {
  const task = { title: 'Polish handles', description: '', phase: 'opening', frequency: 'daily', weekday: 1, minutes: 5, startsOn: '2026-12-17' };
  assert.equal(validateTask(task), true);
  assert.equal(validateTask({ ...task, assignedTo: 'Maria' }), true);
  assert.equal(validateTask({ ...task, assignedTo: 'x'.repeat(101) }), false);
  for (const invalid of [{ title: '   ' }, { title: 'x'.repeat(101) }, { phase: 'unknown' }, { frequency: 'never' }, { minutes: 0 }, { minutes: 181 }, { weekday: 7 }, { startsOn: 'tomorrow' }]) {
    assert.equal(validateTask({ ...task, ...invalid }), false);
  }
});

test('hourly completions are independent across hours without changing daily completions', () => {
  const hourly = { id: 'hourly-check', frequency: 'hourly' };
  const daily = { id: 'daily-check', frequency: 'daily' };
  const records = { [completionId(hourly, 9)]: { completed: true }, [completionId(daily, 9)]: { completed: true } };
  assert.equal(isDue(hourly, '2026-12-17'), true);
  assert.equal(progress([hourly, daily], records, 9).done, 2);
  assert.equal(progress([hourly, daily], records, 10).done, 1);
  assert.notEqual(completionId(hourly, 9), completionId(hourly, 10));
  assert.equal(completionId(daily, 9), completionId(daily, 10));
  assert.equal(validateTask({ title: 'Hourly check', description: '', phase: 'service', frequency: 'hourly', weekday: 4, minutes: 5, startsOn: '2026-12-17' }), true);
});

test('tombstones remove starter and custom tasks while preserving other tasks', () => {
  const custom = { id: 'custom-task', title: 'Custom task', custom: true };
  assert.equal(visibleTasks({ [custom.id]: custom }).length, 15);
  const records = { 'tables-opening': { id: 'tables-opening', deleted: true }, [custom.id]: { id: custom.id, deleted: true } };
  assert.equal(visibleTasks(records).length, 13);
  assert.equal(visibleTasks(records).some((task) => task.id === 'tables-opening'), false);
});

test('edited starter routines replace their defaults without appearing twice', () => {
  const edited = { ...STARTER_TASKS[0], title: 'Prepare every table', startsOn: '2020-01-01', custom: true };
  const tasks = visibleTasks({ [edited.id]: edited });
  assert.equal(tasks.length, STARTER_TASKS.length);
  assert.equal(tasks.find((task) => task.id === edited.id)?.title, 'Prepare every table');
});

test('deletion code must match exactly; an empty or incorrect code fails', async () => {
  assert.equal(await verifyDeletionCode('2442'), true);
  for (const value of ['', 'wrong', '#Br549', ' 2442', '2442 ', undefined]) {
    assert.equal(await verifyDeletionCode(value), false);
  }
});

test('website entry uses its own exact password', async () => {
  assert.equal(await verifyAppPassword('#Br549'), true);
  for (const value of ['', '2442', '#br549', ' #Br549', '#Br549 ', undefined]) {
    assert.equal(await verifyAppPassword(value), false);
  }
});

test('problem validation bounds input and requires a meaningful title and report metadata', () => {
  const problem = { id: 'entrance-handle', title: 'Loose door handle', description: '', reportedAt: 123, reportedBy: 'Alex' };
  assert.equal(validateProblem(problem), true);
  for (const invalid of [{ id: '../other' }, { title: '   ' }, { title: 'x'.repeat(101) }, { description: 'x'.repeat(301) }, { reportedAt: -1 }, { reportedAt: 1.5 }, { reportedBy: 'x'.repeat(101) }]) {
    assert.equal(validateProblem({ ...problem, ...invalid }), false);
  }
});

test('the current problems list excludes deleted or invalid records and shows newest reports first', () => {
  const old = { id: 'old', title: 'Loose door handle', description: '', reportedAt: 123, reportedBy: 'Alex' };
  const recent = { ...old, id: 'recent', title: 'Broken chair', reportedAt: 456 };
  assert.deepEqual(visibleProblems({ old, recent, gone: { id: 'gone', deleted: true }, bad: { title: '' } }).map((problem) => problem.id), ['recent', 'old']);
});

test('solutions are optional for old records, bounded, and required before marking resolved', () => {
  const problem = { id: 'handle', title: 'Loose handle', description: '', reportedAt: 1, reportedBy: 'Alex' };
  assert.equal(validateProblem(problem), true);
  assert.equal(validateProblem({ ...problem, solution: 'Tighten screws', status: 'resolved', solutionBy: 'Alex', solutionAt: 2 }), true);
  for (const invalid of [{ status: 'resolved' }, { solution: 'x'.repeat(1001) }, { status: 'unknown' }, { solutionAt: -1 }, { solutionBy: 'x'.repeat(101) }]) assert.equal(validateProblem({ ...problem, ...invalid }), false);
});

test('restaurant future plans allow 2,000 words and reject a 2,001st word', () => {
  const plan = { id: 'future-plan', title: 'New service', body: Array(PLAN_WORD_LIMIT).fill('idea').join(' '), category: 'restaurant-future-plans', createdAt: 1 };
  assert.equal(countWords(plan.body), PLAN_WORD_LIMIT);
  assert.equal(validateTopic(plan), true);
  assert.equal(validateTopic({ ...plan, body: `${plan.body} extra` }), false);
  assert.equal(validateTopic({ ...plan, body: 'x'.repeat(100001) }), false);
  assert.equal(validateTopic({ ...plan, category: 'team-morale', body: 'x'.repeat(3001) }), false);
});
