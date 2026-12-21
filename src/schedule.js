export const PHASES = [
  { id: 'opening', label: 'Opening', timing: 'Before service', icon: 'sun' },
  { id: 'service', label: 'During service', timing: 'Throughout the day', icon: 'coffee' },
  { id: 'closing', label: 'Closing', timing: 'After service', icon: 'moon' },
  { id: 'weekly', label: 'Weekly deep clean', timing: 'By scheduled weekday', icon: 'sparkles' },
];

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const STARTER_TASKS = [
  ['tables-opening', 'Clean and set the tables', 'Wipe tables and chairs, then check that each place setting is ready.', 'opening', 10],
  ['floors-opening', 'Sweep the dining room', 'Sweep under tables, along the walls, and around the entrance.', 'opening', 10],
  ['stations-opening', 'Stock the service stations', 'Refill napkins, cutlery, condiments, and takeaway supplies.', 'opening', 5],
  ['entrance-opening', 'Check the entrance and windows', 'Remove fingerprints from door handles and entrance glass.', 'opening', 5],
  ['tables-service', 'Wipe and reset tables', 'Repeat after each party. Clear dishes and clean tables and seats.', 'service', 5],
  ['spills-service', 'Check floors and clear spills', 'Repeat throughout service. Keep walkways clear and attend to spills promptly.', 'service', 5],
  ['stations-service', 'Refresh stations and empty bins', 'Check supplies and bin levels regularly throughout service.', 'service', 5],
  ['surfaces-closing', 'Clean tables, chairs, and high-touch points', 'Clean chair backs, menus, handles, and service counters.', 'closing', 15],
  ['bins-closing', 'Empty and clean the bins', 'Remove waste, clean bin surfaces, and fit fresh liners.', 'closing', 10],
  ['floors-closing', 'Sweep and mop the floors', 'Move chairs as needed and place wet-floor signs until floors are dry.', 'closing', 20],
  ['reset-closing', 'Reset for the next service', 'Restock stations and leave the dining room tidy and ready.', 'closing', 10],
  ['seating-weekly', 'Deep clean seats and booths', 'Clean seams, bases, and the space beneath booth seating.', 'weekly', 25],
  ['details-weekly', 'Dust ledges, vents, and fixtures', 'Use appropriate equipment to safely reach accessible surfaces.', 'weekly', 20],
  ['edges-weekly', 'Clean floor edges and table bases', 'Detail clean corners, skirting, and table and chair legs.', 'weekly', 20],
].map(([id, title, description, phase, minutes]) => ({
  id, title, description, phase, minutes,
  frequency: phase === 'weekly' ? 'weekly' : 'daily',
  weekday: 1,
  custom: false,
}));

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function moveDate(value, amount) {
  const date = parseDate(value);
  date.setDate(date.getDate() + amount);
  return localDate(date);
}

export function isDue(task, date) {
  if (task.startsOn && date < task.startsOn) return false;
  return task.frequency !== 'weekly' || parseDate(date).getDay() === task.weekday;
}

export function completionId(task, hour) {
  return task.frequency === 'hourly' ? `${task.id}--hour-${String(hour).padStart(2, '0')}` : task.id;
}

export function visibleTasks(records = {}) {
  return [...STARTER_TASKS.filter((task) => !records[task.id]?.deleted).map((task) => records[task.id]?.title ? records[task.id] : task),
    ...Object.values(records).filter((task) => task && task.custom && !task.deleted && task.id && task.title && !STARTER_TASKS.some((starter) => starter.id === task.id))];
}

export function progress(tasks, completions, hour = new Date().getHours()) {
  const total = tasks.length;
  const done = tasks.filter((task) => completions[completionId(task, hour)]?.completed).length;
  return { total, done, remaining: total - done, percent: total ? Math.round(done / total * 100) : 0 };
}

export function validateTask(task) {
  return typeof task.title === 'string' && task.title.trim().length > 0 && task.title.length <= 100
    && typeof task.description === 'string' && task.description.length <= 300
    && (task.assignedTo === undefined || (typeof task.assignedTo === 'string' && task.assignedTo.length <= 100))
    && (task.area === undefined || ['dining-room', 'back-of-house'].includes(task.area))
    && PHASES.some((phase) => phase.id === task.phase)
    && ['hourly', 'daily', 'weekly'].includes(task.frequency)
    && Number.isInteger(task.weekday) && task.weekday >= 0 && task.weekday <= 6
    && Number.isInteger(task.minutes) && task.minutes >= 1 && task.minutes <= 180
    && /^\d{4}-\d{2}-\d{2}$/.test(task.startsOn);
}
