import test from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_TASKS, isDue, moveDate, localDate, parseDate, progress, validateTask } from '../src/schedule.js';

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
  for (const invalid of [{ title: '   ' }, { title: 'x'.repeat(101) }, { phase: 'unknown' }, { frequency: 'never' }, { minutes: 0 }, { minutes: 181 }, { weekday: 7 }, { startsOn: 'tomorrow' }]) {
    assert.equal(validateTask({ ...task, ...invalid }), false);
  }
});
