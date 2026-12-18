import { watchAccount, signInWithGoogle, logOut, authErrorMessage } from './auth.js';
import { PHASES, WEEKDAYS, STARTER_TASKS, localDate, parseDate, moveDate, isDue, progress } from './schedule.js';
import { createStore } from './store.js';
import { icon, googleIcon, escape, pageTemplate } from './view.js';
import './style.css';

let selectedDate = localDate();
let selectedPhase = 'all';
let selectedStatus = 'all';
let search = '';
let user = null;
let accountReady = false;
let authBusy = false;
let data = { tasks: {}, completions: {} };
let syncState = 'local';
let syncMessage = 'Saved on this device';
let lastDay = localDate();

document.querySelector('#app').innerHTML = pageTemplate(selectedDate);

function notify(message) {
  const notification = document.querySelector('#notification');
  notification.querySelector('span').textContent = message;
  notification.hidden = false;
}

function renderAccount() {
  document.querySelector('#account').innerHTML = user
    ? `<div class="account-person"><span class="avatar">${escape((user.displayName || user.email || 'G').slice(0, 1).toUpperCase())}</span><span><strong>${escape(user.displayName || 'Google account')}</strong><small>Personal checklist</small></span></div><button class="icon-button" id="sign-out" aria-label="Sign out" ${authBusy ? 'disabled' : ''}>${icon('logout')}</button>`
    : `<span class="device-label"><span class="connection-dot"></span> Device checklist</span><button class="button google-button" id="sign-in" ${!accountReady || authBusy ? 'disabled' : ''}>${googleIcon} ${authBusy || !accountReady ? 'Connecting…' : 'Sign in with Google'}</button>`;
}

function renderStatus() {
  document.querySelector('#save-status').innerHTML = `<span class="connection-dot ${syncState === 'synced' ? 'connected' : ''}"></span><span>${escape(syncMessage)}</span>`;
  document.querySelector('#sync-retry').hidden = !user || syncState === 'synced' || syncState === 'syncing';
}

function allTasks() {
  return [...STARTER_TASKS, ...Object.values(data.tasks).filter((task) => task && task.custom && task.id && task.title)];
}

function renderSchedule() {
  const all = allTasks();
  const due = all.filter((task) => isDue(task, selectedDate));
  const completions = data.completions[selectedDate] || {};
  const dailyProgress = progress(due, completions);
  document.querySelector('#total-count').innerHTML = `${dailyProgress.total} <small>for this day</small>`;
  document.querySelector('#done-count').innerHTML = `${dailyProgress.done} <small>${dailyProgress.done ? 'looking good' : 'a fresh start'}</small>`;
  document.querySelector('#remaining-count').innerHTML = `${dailyProgress.remaining} <small>${dailyProgress.remaining ? 'one at a time' : 'all taken care of'}</small>`;
  const dateText = parseDate(selectedDate).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  document.querySelector('#date-description').textContent = `${selectedDate === localDate() ? 'Today · ' : ''}${dateText}`;
  document.querySelector('#schedule-date').value = selectedDate;
  document.querySelector('#progress-description').textContent = `${dailyProgress.done} of ${dailyProgress.total} tasks complete`;
  document.querySelector('#progress-percent').textContent = `${dailyProgress.percent}%`;
  document.querySelector('#progress-fill').style.width = `${dailyProgress.percent}%`;
  document.querySelector('.progress-track').setAttribute('aria-valuenow', dailyProgress.percent);
  document.querySelectorAll('[data-phase]').forEach((button) => {
    const active = button.dataset.phase === selectedPhase;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active);
    button.tabIndex = active ? 0 : -1;
    button.querySelector('span').textContent = button.dataset.phase === 'all' ? due.length : due.filter((task) => task.phase === button.dataset.phase).length;
  });
  const candidates = selectedPhase === 'weekly'
    ? all.filter((task) => task.phase === 'weekly' && (!task.startsOn || task.startsOn <= selectedDate))
    : due.filter((task) => selectedPhase === 'all' || task.phase === selectedPhase);
  const filtered = candidates.filter((task) => {
    const done = !!completions[task.id]?.completed && isDue(task, selectedDate);
    return (selectedStatus === 'all' || (selectedStatus === 'done' ? done : !done))
      && `${task.title} ${task.description}`.toLowerCase().includes(search.toLowerCase());
  });
  const tasksContainer = document.querySelector('#tasks');
  tasksContainer.innerHTML = PHASES.map((phase) => {
    const tasks = filtered.filter((task) => task.phase === phase.id);
    if (!tasks.length) return '';
    const groupProgress = progress(due.filter((task) => task.phase === phase.id), completions);
    return `<section class="task-group" aria-labelledby="heading-${phase.id}"><div class="group-heading"><span class="phase-icon ${phase.id}">${icon(phase.icon)}</span><h3 id="heading-${phase.id}">${phase.label}</h3><span class="group-timing">${phase.timing}</span><span class="group-count">${groupProgress.done}/${groupProgress.total}</span></div>${tasks.map((task) => {
      const dueToday = isDue(task, selectedDate);
      const completed = dueToday && completions[task.id]?.completed;
      const record = completions[task.id];
      return `<div class="task-row ${completed ? 'is-complete' : ''} ${!dueToday ? 'not-due' : ''}"><label class="task-check"><input id="task-${escape(task.id)}" type="checkbox" data-task="${escape(task.id)}" ${completed ? 'checked' : ''} ${!dueToday ? 'disabled' : ''} aria-label="${escape(task.title)}"><span>${icon('check')}</span></label><div class="task-copy"><label for="task-${escape(task.id)}" class="task-title">${escape(task.title)}</label><p>${escape(task.description)}</p>${completed ? `<span class="completion-note">${icon('check')} Completed by ${escape(record.completedBy)} at ${new Date(record.completedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>` : ''}${!dueToday ? `<span class="scheduled-note">Scheduled for ${WEEKDAYS[task.weekday]}</span>` : ''}</div><span class="task-duration">${icon('clock')} ${task.minutes} min</span>${task.custom ? `<button class="icon-button delete-task" data-delete="${escape(task.id)}" aria-label="Delete ${escape(task.title)}">${icon('trash')}</button>` : '<span class="task-end"></span>'}</div>`;
    }).join('')}</section>`;
  }).join('') || `<div class="empty-state">${icon(selectedStatus === 'done' ? 'check' : 'sparkles')}<h3>${selectedStatus === 'done' ? 'A fresh start awaits' : 'All clear here'}</h3><p>${search ? 'No tasks match your search. Try another word.' : selectedStatus === 'done' ? 'Completed tasks will appear here as you go.' : 'There are no tasks in this view. Choose another phase or add a routine.'}</p></div>`;
}

const store = createStore({
  onChange(state) { data = state; renderSchedule(); },
  onStatus(state, message) { syncState = state; syncMessage = message; renderStatus(); },
});
store.setAccount(null, selectedDate);
renderAccount();

watchAccount((account) => {
  const changed = user?.uid !== account?.uid;
  user = account;
  accountReady = true;
  if (changed) store.setAccount(user, selectedDate);
  renderAccount();
}, () => {
  accountReady = true;
  renderAccount();
  notify('Account access is unavailable. You can still use the device checklist.');
});

document.querySelector('#account').addEventListener('click', async (event) => {
  const signIn = event.target.closest('#sign-in');
  const signOut = event.target.closest('#sign-out');
  if ((!signIn && !signOut) || authBusy) return;
  authBusy = true;
  const request = signIn ? signInWithGoogle() : logOut();
  renderAccount();
  try {
    await request;
    notify(signIn ? 'Signed in. Your account has its own checklist; device-only work stays separate.' : 'Signed out. You are viewing this device’s checklist.');
  } catch (error) {
    notify(signIn ? authErrorMessage(error) : 'We could not sign you out. Please try again.');
  } finally { authBusy = false; renderAccount(); }
});

function changeDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '2020-01-01' || value > '2099-12-31') return;
  selectedDate = value;
  store.setDate(value);
}
document.querySelector('#schedule-date').addEventListener('change', (event) => changeDate(event.target.value));
document.querySelector('.previous-date').addEventListener('click', () => changeDate(moveDate(selectedDate, -1)));
document.querySelector('.next-date').addEventListener('click', () => changeDate(moveDate(selectedDate, 1)));
document.querySelector('#today').addEventListener('click', () => changeDate(localDate()));

function selectPhase(phase) {
  selectedPhase = phase;
  document.querySelectorAll('[data-nav]').forEach((link) => link.classList.toggle('active', link.dataset.nav === (phase === 'weekly' ? 'weekly' : 'schedule')));
  renderSchedule();
}
document.querySelectorAll('[data-phase]').forEach((button) => button.addEventListener('click', () => selectPhase(button.dataset.phase)));
document.querySelector('.phase-tabs').addEventListener('keydown', (event) => {
  const buttons = [...document.querySelectorAll('[data-phase]')];
  const index = buttons.indexOf(document.activeElement);
  if (index < 0 || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
  buttons[next].focus();
  selectPhase(buttons[next].dataset.phase);
});
document.querySelectorAll('[data-nav]').forEach((link) => link.addEventListener('click', () => selectPhase(link.dataset.nav === 'weekly' ? 'weekly' : 'all')));
document.querySelector('.brand').addEventListener('click', () => { search = ''; document.querySelector('#search').value = ''; selectPhase('all'); setStatus('all'); changeDate(localDate()); });

function setStatus(status) {
  selectedStatus = status;
  document.querySelectorAll('[data-status]').forEach((button) => {
    const active = button.dataset.status === status;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  });
  renderSchedule();
}
document.querySelectorAll('[data-status]').forEach((button) => button.addEventListener('click', () => setStatus(button.dataset.status)));
document.querySelector('#search').addEventListener('input', (event) => { search = event.target.value; renderSchedule(); });
document.querySelector('#tasks').addEventListener('change', (event) => {
  if (event.target.matches('[data-task]')) {
    const id = event.target.dataset.task;
    store.complete(id, event.target.checked, user?.displayName || user?.email);
    document.querySelector(`[data-task="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }
});
document.querySelector('#tasks').addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete]');
  if (!button) return;
  const task = data.tasks[button.dataset.delete];
  if (task && window.confirm(`Delete “${task.title}” from your recurring schedule?`)) {
    store.removeTask(task.id);
    notify('Task removed from your schedule.');
  }
});

const dialog = document.querySelector('#task-dialog');
const form = document.querySelector('#task-form');
document.querySelector('#add-task').addEventListener('click', () => {
  form.reset();
  form.elements.phase.value = selectedPhase === 'all' ? 'opening' : selectedPhase;
  form.elements.frequency.value = selectedPhase === 'weekly' ? 'weekly' : 'daily';
  form.elements.weekday.value = parseDate(selectedDate).getDay();
  document.querySelector('#weekday-label').hidden = form.elements.frequency.value !== 'weekly';
  document.querySelector('#starts-note').textContent = `This routine starts on ${parseDate(selectedDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}.`;
  document.querySelector('#form-error').hidden = true;
  dialog.showModal();
  form.elements.title.focus();
});
form.elements.phase.addEventListener('change', () => {
  if (form.elements.phase.value === 'weekly') {
    form.elements.frequency.value = 'weekly';
    document.querySelector('#weekday-label').hidden = false;
  }
});
form.elements.frequency.addEventListener('change', () => {
  document.querySelector('#weekday-label').hidden = form.elements.frequency.value !== 'weekly';
  if (form.elements.frequency.value === 'daily' && form.elements.phase.value === 'weekly') form.elements.phase.value = 'opening';
});
for (const id of ['close-dialog', 'cancel-task']) document.querySelector(`#${id}`).addEventListener('click', () => dialog.close());
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(form);
  const task = { id: crypto.randomUUID(), title: fields.get('title').trim(), description: fields.get('description').trim(), phase: fields.get('phase'), minutes: Number(fields.get('minutes')), frequency: fields.get('frequency'), weekday: Number(fields.get('weekday')), startsOn: selectedDate, custom: true };
  try {
    store.addTask(task);
    search = '';
    document.querySelector('#search').value = '';
    setStatus('all');
    selectPhase(task.phase);
    dialog.close();
    notify('Your new task is on the schedule.');
  } catch (error) {
    document.querySelector('#form-error').textContent = error.message;
    document.querySelector('#form-error').hidden = false;
  }
});
document.querySelector('#notification button').addEventListener('click', () => { document.querySelector('#notification').hidden = true; });
document.querySelector('#sync-retry').addEventListener('click', () => store.retry());
window.addEventListener('online', () => { if (user) store.retry(); });
window.addEventListener('offline', () => { syncState = 'local'; syncMessage = 'Offline · changes saved on this device'; renderStatus(); });
window.addEventListener('pageshow', refreshDay);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDay(); });
setInterval(refreshDay, 60_000);
function refreshDay() {
  const today = localDate();
  if (today !== lastDay) {
    if (selectedDate === lastDay) changeDate(today);
    lastDay = today;
  }
}
