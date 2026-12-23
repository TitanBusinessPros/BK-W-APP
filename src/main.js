import { auth, watchAccount, signInWithGoogle, logOut, authErrorMessage } from './auth.js';
import { PHASES, WEEKDAYS, localDate, parseDate, moveDate, isDue, progress, completionId, visibleTasks } from './schedule.js';
import { t, getLanguage, setLanguage, locale, bindTranslations } from './i18n.js';
import { createStore } from './store.js';
import { visibleProblems } from './problems.js';
import { visibleTopics, countWords, PLAN_WORD_LIMIT } from './topics.js';
import { CATEGORIES, categoryFromHash } from './categories.js';
import { icon, googleIcon, escape, pageTemplate } from './view.js';
import { createContentTranslator } from './content-translation.js';
import { APP_NAME } from './branding.js';
import { verifyDeletionCode } from './deletion.js';
import { canEditRestaurant } from './access.js';
import './style.css';

let selectedDate = localDate();
let selectedPhase = 'all';
let selectedStatus = 'all';
let search = '';
let user = auth.currentUser;
if (!user) throw new Error('Google sign-in required.');
let editor = canEditRestaurant(user);
document.documentElement.classList.toggle('viewer', !editor);
let accountReady = true;
let authBusy = false;
let data = { tasks: {}, problems: {}, goals: {}, topics: {}, completions: {} };
let syncState = 'local';
let syncMessage = 'Saved on this device';
let lastDay = localDate();
let selectedHour = new Date().getHours();
let lastHour = selectedHour;
let notificationMessage = '';
let deletionError = '';
let pendingDeletion = null;
let pendingEdit = null;
let pendingAssignId = null;
let taskError = '';
let problemError = '';
let solutionError = '';
let solutionProblemId = null;
let solutionKind = 'problem';
let editingTaskId = null;
let editingProblemId = null;
let editingGoalId = null;
let goalError = '';
let topicError = '';
let editingTopicId = null;
let currentCategory = categoryFromHash(window.location.hash);
let scheduleArea = currentCategory.id === 'back-of-house' ? 'back-of-house' : 'dining-room';

document.querySelector('#app').innerHTML = pageTemplate(selectedDate);
const translateTemplate = bindTranslations(document.querySelector('#app'));
const attribution = `<a class="translation-attribution" href="https://translate.google.com/" target="_blank" rel="noopener noreferrer" aria-label="Traducciones automáticas con Google Translate"><img src="${import.meta.env.BASE_URL}art/google-translate-attribution.png" alt="Powered by Google Translate" width="176" height="16"></a>`;
for (const dialog of document.querySelectorAll('#delete-dialog, #edit-code-dialog, #assign-dialog, #problem-dialog, #goal-dialog, #topic-dialog, #solution-dialog, #task-dialog')) {
  dialog.querySelector('.dialog-heading').insertAdjacentHTML('afterend', attribution.replace('class="translation-attribution"', 'class="translation-attribution dialog-attribution" data-translation-attribution hidden'));
}
document.querySelector('.page-footer').insertAdjacentHTML('beforeend', '<details id="translation-notice" hidden><summary>Sobre las traducciones</summary><p>Algunas traducciones son automáticas y usan Google Translate. Google no garantiza su exactitud, fiabilidad ni idoneidad. Revisa el texto original si necesitas confirmar un detalle.</p><a href="https://translate.google.com/" target="_blank" rel="noopener noreferrer">Google Translate</a><details><summary>Aviso legal en inglés</summary><p lang="en">THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE. GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.</p></details></details>');
const contentTranslator = createContentTranslator(user.uid, () => {
  renderSchedule();
  renderProblems();
  renderGoals();
  renderTopics();
  if (pendingDeletion) renderDeletion();
});

function updateLanguage() {
  document.documentElement.lang = getLanguage();
  document.title = `${t('Dining room')} · ${APP_NAME}`;
  auth.languageCode = getLanguage();
  translateTemplate();
  document.querySelector('#task-dialog .eyebrow').textContent = t(scheduleArea === 'back-of-house' ? 'BACK OF HOUSE' : 'DINING ROOM');
  document.querySelectorAll('[data-language]').forEach((button) => button.setAttribute('aria-pressed', button.dataset.language === getLanguage()));
  document.querySelectorAll('[data-translation-attribution]').forEach((element) => { element.hidden = getLanguage() !== 'es'; });
  document.querySelector('#translation-notice').hidden = getLanguage() !== 'es';
  renderAccount();
  renderSchedule();
  renderProblems();
  renderGoals();
  renderTopics();
  renderStatus();
  if (notificationMessage) document.querySelector('#notification > span').textContent = t(notificationMessage);
  if (deletionError) document.querySelector('#delete-error').textContent = t(deletionError);
  if (taskError) document.querySelector('#form-error').textContent = t(taskError);
  if (problemError) document.querySelector('#problem-error').textContent = t(problemError);
  if (solutionError) document.querySelector('#solution-error').textContent = t(solutionError);
  if (goalError) document.querySelector('#goal-error').textContent = t(goalError);
  if (topicError) document.querySelector('#topic-error').textContent = t(topicError);
  if (document.querySelector('#topic-dialog').open) configureTopicForm(!!editingTopicId);
  if (pendingDeletion) renderDeletion();
  updateStartsNote();
  renderCategory();
}

function renderCategory() {
  document.querySelectorAll('[data-category-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.categoryPanel !== currentCategory.id;
  });
  document.querySelectorAll('[data-category-link]').forEach((link) => {
    const active = link.dataset.categoryLink === currentCategory.id;
    link.classList.toggle('active', active);
    link.setAttribute('aria-selected', active);
    link.tabIndex = active ? 0 : -1;
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (window.innerWidth > 850 || document.querySelector('.sidebar').classList.contains('open')) {
    document.querySelector('.nav-item.active')?.scrollIntoView({ block: 'nearest' });
  }
  document.querySelector('#current-category').textContent = t(currentCategory.label);
  if (['dining-room', 'back-of-house'].includes(currentCategory.id)) {
    scheduleArea = currentCategory.id;
    document.querySelector(`#${scheduleArea}-schedule-host`).appendChild(document.querySelector('#shared-schedule'));
    renderSchedule();
  }
  document.title = `${t(currentCategory.label)} · ${APP_NAME}`;
}

function navigateCategory(id) {
  currentCategory = CATEGORIES.find((category) => category.id === id) || CATEGORIES[0];
  const hash = `#${currentCategory.id}`;
  if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  renderCategory();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function syncCategoryFromURL() {
  currentCategory = categoryFromHash(window.location.hash);
  renderCategory();
}
window.addEventListener('popstate', syncCategoryFromURL);
window.addEventListener('hashchange', syncCategoryFromURL);
const sidebar = document.querySelector('#workspace-sidebar');
const sidebarOpen = document.querySelector('.sidebar-open');
const sidebarClose = document.querySelector('.sidebar-close');
const sidebarBackdrop = document.querySelector('.sidebar-backdrop');
const compactNavigation = window.matchMedia('(max-width: 850px)');
function setSidebarOpen(open, restoreFocus = false) {
  const visible = open && compactNavigation.matches;
  sidebar.classList.toggle('open', visible);
  sidebarBackdrop.hidden = !visible;
  sidebarOpen.setAttribute('aria-expanded', visible);
  if (visible) sidebarClose.focus();
  else if (restoreFocus && compactNavigation.matches) sidebarOpen.focus();
}
sidebarOpen.addEventListener('click', () => setSidebarOpen(true));
sidebarClose.addEventListener('click', () => setSidebarOpen(false, true));
sidebarBackdrop.addEventListener('click', () => setSidebarOpen(false, true));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && sidebar.classList.contains('open')) setSidebarOpen(false, true);
});
compactNavigation.addEventListener('change', () => setSidebarOpen(false));
document.querySelectorAll('[data-category-link]').forEach((link) => link.addEventListener('click', (event) => {
  event.preventDefault();
  navigateCategory(link.dataset.categoryLink);
  if (compactNavigation.matches) setSidebarOpen(false, true);
}));
document.querySelector('.category-tabs').addEventListener('keydown', (event) => {
  const tabs = [...document.querySelectorAll('[data-category-link]')];
  const index = tabs.indexOf(document.activeElement);
  if (index < 0 || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
  navigateCategory(tabs[next].dataset.categoryLink);
  tabs[next].focus();
});

function taskTitle(task) { return contentTranslator.display(task.title); }
function taskDescription(task) { return contentTranslator.display(task.description); }
function translationAttribution() { return getLanguage() === 'es' ? attribution : ''; }
function editableValue(field, original) {
  field.dataset.original = original || '';
  field.dataset.display = field.value;
}
function savedValue(field) {
  return field.value === field.dataset.display ? field.dataset.original || field.value : field.value;
}
async function fillEditor(field, original) {
  field.value = await contentTranslator.translate(original || '');
  editableValue(field, original);
}
function hourLabel(hour) {
  const date = parseDate(selectedDate);
  date.setHours(hour, 0, 0, 0);
  return date.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
}

function notify(message) {
  notificationMessage = message;
  const notification = document.querySelector('#notification');
  notification.querySelector('span').textContent = t(message);
  notification.hidden = false;
}

function renderAccount() {
  document.querySelector('#account').innerHTML = user
    ? `<div class="account-person"><span class="avatar">${escape((user.displayName || user.email || 'G').slice(0, 1).toUpperCase())}</span><span><strong>${escape(user.displayName || t('Google account'))}</strong><small>${t('Shared restaurant workspace')} · ${t(editor ? 'Editor' : 'View only')}</small></span></div><button class="icon-button" id="sign-out" aria-label="${t('Sign out')}" ${authBusy ? 'disabled' : ''}>${icon('logout')}</button>`
    : `<span class="device-label"><span class="connection-dot"></span> ${t('Device checklist')}</span><button class="button google-button" id="sign-in" ${!accountReady || authBusy ? 'disabled' : ''}>${googleIcon} ${t(authBusy || !accountReady ? 'Connecting…' : 'Sign in with Google')}</button>`;
}

function renderStatus() {
  for (const selector of ['#save-status', '#problem-save-status', '#goal-save-status']) {
    document.querySelector(selector).innerHTML = syncState === 'local'
      ? `<span class="connection-dot"></span><span>${escape(t('Saved on this device only. Not shared yet.'))}</span>`
      : `<span class="connection-dot ${syncState === 'synced' ? 'connected' : ''}"></span><span>${escape(t(syncMessage))}</span>`;
  }
  document.querySelector('#sync-retry').hidden = !user || syncState === 'synced' || syncState === 'syncing';
}

function allTasks() {
  return visibleTasks(data.tasks).filter((task) => (task.area || 'dining-room') === scheduleArea);
}

function renderIssueList(kind) {
  const isGoal = kind === 'goal';
  const problems = visibleProblems(isGoal ? data.goals : data.problems);
  document.querySelector(isGoal ? '#goal-count' : '#problem-count').textContent = t(isGoal ? (problems.length === 1 ? '1 customer service goal' : '{count} customer service goals') : (problems.length === 1 ? '1 current problem' : '{count} current problems'), { count: problems.length });
  document.querySelector(isGoal ? '#goals-list' : '#problems-list').innerHTML = problems.length
    ? `<ul class="problem-list">${problems.map((original) => {
      const problem = { ...original, title: contentTranslator.display(original.title), description: contentTranslator.display(original.description), solution: contentTranslator.display(original.solution) };
      const name = problem.reportedBy === 'Device checklist' ? t(problem.reportedBy) : problem.reportedBy;
      const date = new Date(problem.reportedAt).toLocaleString(locale(), { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
      const resolved = problem.status === 'resolved';
      return `<li class="problem-row ${resolved ? 'problem-resolved' : ''}"><span class="problem-indicator">${icon(resolved ? 'check' : 'alert')}</span><div class="problem-copy"><div class="problem-title-row"><h3>${escape(problem.title)}</h3><span class="problem-status ${resolved ? 'resolved' : ''}">${t(resolved ? (isGoal ? 'Achieved' : 'Resolved') : 'Open')}</span></div>${problem.description ? `<p>${escape(problem.description)}</p>` : ''}<span class="problem-meta">${escape(t(isGoal ? 'Added by {name} · {date}' : 'Reported by {name} · {date}', { name, date }))}</span>${problem.solution ? `<div class="problem-solution"><strong>${t('Solution')}</strong><p>${escape(problem.solution)}</p><small>${escape(t('Solution updated by {name}', { name: problem.solutionBy || t('Google account') }))}</small></div>` : ''}<button class="button solution-button" data-solution="${escape(problem.id)}" data-kind="${kind}" aria-label="${escape(t(problem.solution ? 'Edit solution for {title}' : 'Add solution for {title}', { title: problem.title }))}">${icon('check')} ${t(problem.solution ? 'Edit solution' : 'Add solution')}</button><button class="button" data-edit-${kind}="${escape(problem.id)}" aria-label="${escape(t(isGoal ? 'Edit goal: {title}' : 'Edit problem: {title}', { title: problem.title }))}">${t('Edit')}</button></div><button class="icon-button delete-task" data-delete-${kind}="${escape(problem.id)}" aria-label="${escape(t(isGoal ? 'Delete goal: {title}' : 'Delete problem: {title}', { title: problem.title }))}">${icon('trash')}</button></li>`;
    }).join('')}</ul>`
    : `<div class="empty-state problem-empty">${icon(isGoal ? 'check' : 'alert')}<h3>${t(isGoal ? 'No customer service goals' : 'No known problems')}</h3><p>${t(isGoal ? 'Add a goal to improve the guest experience.' : 'Add a problem when something needs attention.')}</p></div>`;
  if (problems.length && getLanguage() === 'es') document.querySelector(isGoal ? '#goals-list' : '#problems-list').insertAdjacentHTML('afterbegin', translationAttribution());
}

function renderProblems() { renderIssueList('problem'); }
function renderGoals() { renderIssueList('goal'); }

function renderTopics() {
  const allTopics = visibleTopics(data.topics);
  const views = [
    ['team-morale', '#topic-count', '#topics-list', '1 team morale topic', '{count} team morale topics', 'No team morale topics yet', 'Add a topic to start the conversation.'],
    ['future-promotions', '#promotion-count', '#promotions-list', '1 future promotion topic', '{count} future promotion topics', 'No future promotion topics yet', 'Add a topic to plan a promotion.'],
    ['restaurant-future-plans', '#plan-count', '#plans-list', '1 restaurant future plan', '{count} restaurant future plans', 'No restaurant future plans yet', 'Add a plan to record your ideas.'],
  ];
  for (const [category, countSelector, listSelector, singular, plural, emptyTitle, emptyText] of views) {
  const plans = category === 'restaurant-future-plans';
  const topics = allTopics.filter((topic) => (topic.category || 'team-morale') === category);
  document.querySelector(countSelector).textContent = t(topics.length === 1 ? singular : plural, { count: topics.length });
  const list = document.querySelector(listSelector);
  list.innerHTML = topics.length
    ? `<ul class="problem-list">${topics.map((topic) => {
      const title = contentTranslator.display(topic.title);
      const body = contentTranslator.display(topic.body);
      return `<li class="problem-row"><span class="problem-indicator">${icon(plans ? 'calendar' : 'sparkles')}</span><div class="problem-copy"><h3>${escape(title)}</h3>${body ? `${plans ? `<strong class="topic-comment-heading">${t('Comments')}</strong>` : ''}<p class="topic-body">${escape(body)}</p>` : ''}<button class="button" data-edit-topic="${escape(topic.id)}" aria-label="${escape(t('Edit topic: {title}', { title }))}">${t('Edit')}</button></div><button class="icon-button delete-task" data-delete-topic="${escape(topic.id)}" aria-label="${escape(t('Delete topic: {title}', { title }))}">${icon('trash')}</button></li>`;
    }).join('')}</ul>`
    : `<div class="empty-state problem-empty">${icon(plans ? 'calendar' : 'sparkles')}<h3>${t(emptyTitle)}</h3><p>${t(emptyText)}</p></div>`;
  if (topics.length && getLanguage() === 'es') list.insertAdjacentHTML('afterbegin', translationAttribution());
  }
}

function renderDeletion() {
  const kind = pendingDeletion.kind;
  document.querySelector('#delete-dialog-title').textContent = t(kind === 'topic' ? 'Delete topic?' : kind === 'goal' ? 'Delete goal?' : kind === 'problem' ? 'Delete problem?' : 'Delete task?');
  document.querySelector('#delete-task-name').textContent = contentTranslator.display(pendingDeletion.item.title);
  document.querySelector('#delete-description').textContent = t(kind === 'topic' ? 'Enter the security code to remove this topic. The code is required every time.' : kind === 'goal' ? 'Enter the security code to remove this goal. The code is required every time.' : kind === 'problem' ? 'Enter the security code to remove this problem from the list. The code is required every time.' : 'Enter the security code to remove this task from the schedule. The code is required every time.');
  document.querySelector('#confirm-delete').innerHTML = `${icon('trash')} ${t(kind === 'topic' ? 'Delete topic' : kind === 'goal' ? 'Delete goal' : kind === 'problem' ? 'Delete problem' : 'Delete task')}`;
}

function renderSchedule() {
  const all = allTasks();
  const due = all.filter((task) => isDue(task, selectedDate));
  const completions = data.completions[selectedDate] || {};
  const dailyProgress = progress(due, completions, selectedHour);
  document.querySelector('#total-count').innerHTML = `${dailyProgress.total} <small>${t('for this day')}</small>`;
  document.querySelector('#done-count').innerHTML = `${dailyProgress.done} <small>${t(dailyProgress.done ? 'looking good' : 'a fresh start')}</small>`;
  document.querySelector('#remaining-count').innerHTML = `${dailyProgress.remaining} <small>${t(dailyProgress.remaining ? 'one at a time' : 'all taken care of')}</small>`;
  const dateText = parseDate(selectedDate).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  document.querySelector('#date-description').textContent = `${selectedDate === localDate() ? `${t('Today')} · ` : ''}${dateText}`;
  document.querySelector('#schedule-date').value = selectedDate;
  document.querySelector('#progress-description').textContent = t('{done} of {total} tasks complete', dailyProgress);
  document.querySelector('#hour-controls').hidden = !due.some((task) => task.frequency === 'hourly');
  document.querySelector('#schedule-hour').innerHTML = Array.from({ length: 24 }, (_, hour) => `<option value="${hour}" ${hour === selectedHour ? 'selected' : ''}>${hourLabel(hour)}</option>`).join('');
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
    const done = !!completions[completionId(task, selectedHour)]?.completed && isDue(task, selectedDate);
    return (selectedStatus === 'all' || (selectedStatus === 'done' ? done : !done))
      && `${taskTitle(task)} ${taskDescription(task)} ${task.title} ${task.description} ${task.assignedTo || ''}`.toLocaleLowerCase(locale()).includes(search.toLocaleLowerCase(locale()));
  });
  const tasksContainer = document.querySelector('#tasks');
  tasksContainer.innerHTML = PHASES.map((phase) => {
    const tasks = filtered.filter((task) => task.phase === phase.id);
    if (!tasks.length) return '';
    const groupProgress = progress(due.filter((task) => task.phase === phase.id), completions, selectedHour);
    return `<section class="task-group" aria-labelledby="heading-${phase.id}"><div class="group-heading"><span class="phase-icon ${phase.id}">${icon(phase.icon)}</span><h3 id="heading-${phase.id}">${t(phase.label)}</h3><span class="group-timing">${t(phase.timing)}</span><span class="group-count">${groupProgress.done}/${groupProgress.total}</span></div>${tasks.map((task) => {
      const dueToday = isDue(task, selectedDate);
      const record = completions[completionId(task, selectedHour)];
      const completed = dueToday && record?.completed;
      const title = taskTitle(task);
      const completedText = completed ? t('Completed by {name} at {time}', { name: record.completedBy === 'Device checklist' ? t(record.completedBy) : record.completedBy, time: new Date(record.completedAt).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }) }) : '';
      return `<div class="task-row ${completed ? 'is-complete' : ''} ${!dueToday ? 'not-due' : ''}"><label class="task-check"><input id="task-${escape(task.id)}" type="checkbox" data-task="${escape(task.id)}" ${completed ? 'checked' : ''} ${!dueToday || !editor ? 'disabled' : ''} aria-label="${escape(title)}"><span>${icon('check')}</span></label><div class="task-copy"><label for="task-${escape(task.id)}" class="task-title">${escape(title)}</label><p>${escape(taskDescription(task))}</p>${task.frequency === 'hourly' ? `<span class="hourly-note">${icon('clock')} ${t('Every hour · {hour}', { hour: hourLabel(selectedHour) })}</span>` : ''}${completed ? `<span class="completion-note">${icon('check')} ${escape(completedText)}</span>` : ''}${!dueToday ? `<span class="scheduled-note">${t('Scheduled for {day}', { day: t(WEEKDAYS[task.weekday]) })}</span>` : ''}</div><span class="task-duration">${icon('clock')} ${task.minutes} min</span><button class="button" data-edit-task="${escape(task.id)}" aria-label="${escape(t('Edit task: {title}', { title }))}">${t('Edit')}</button><button class="icon-button delete-task" data-delete="${escape(task.id)}" aria-label="${escape(t('Delete {title}', { title }))}">${icon('trash')}</button></div>`;
    }).join('')}</section>`;
  }).join('') || `<div class="empty-state">${icon(selectedStatus === 'done' ? 'check' : 'sparkles')}<h3>${t(selectedStatus === 'done' ? 'A fresh start awaits' : 'All clear here')}</h3><p>${t(search ? 'No tasks match your search. Try another word.' : selectedStatus === 'done' ? 'Completed tasks will appear here as you go.' : 'There are no tasks in this view. Choose another phase or add a routine.')}</p></div>`;
  for (const task of filtered) {
    const editButton = tasksContainer.querySelector(`[data-edit-task="${CSS.escape(task.id)}"]`);
    if (!editButton) continue;
    const assignButton = document.createElement('button');
    assignButton.type = 'button';
    assignButton.className = 'button assign-button';
    assignButton.dataset.assignTask = task.id;
    assignButton.setAttribute('aria-label', t('Assign {title}', { title: taskTitle(task) }));
    assignButton.textContent = t('Assign');
    editButton.before(assignButton);
    if (task.assignedTo) {
      const label = document.createElement('span');
      label.className = 'assignment-note';
      label.textContent = t('Assigned to {name}', { name: task.assignedTo });
      editButton.closest('.task-row').querySelector('.task-copy').append(label);
    }
  }
  if (filtered.length && getLanguage() === 'es') tasksContainer.insertAdjacentHTML('afterbegin', translationAttribution());
}

const store = createStore({
  onChange(state) { data = state; renderSchedule(); renderProblems(); renderGoals(); renderTopics(); },
  onStatus(state, message) { syncState = state; syncMessage = message; renderStatus(); },
});
store.setAccount(user, selectedDate);
renderAccount();

watchAccount((account) => {
  const changed = user?.uid !== account?.uid;
  if (changed) {
    for (const id of ['delete-dialog', 'edit-code-dialog', 'assign-dialog', 'problem-dialog', 'goal-dialog', 'topic-dialog', 'task-dialog', 'solution-dialog']) document.querySelector(`#${id}`).close();
  }
  user = account;
  editor = canEditRestaurant(user);
  document.documentElement.classList.toggle('viewer', !editor);
  accountReady = true;
  if (changed) store.setAccount(user, selectedDate);
  renderAccount();
}, () => {
  accountReady = true;
  renderAccount();
  notify('Account access is unavailable. Please sign in with Google again.');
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
    notify(signIn ? 'Signed in to the shared restaurant workspace.' : 'Signed out.');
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
document.querySelector('#schedule-hour').addEventListener('change', (event) => {
  selectedHour = Number(event.target.value);
  renderSchedule();
});
document.querySelector('.previous-date').addEventListener('click', () => changeDate(moveDate(selectedDate, -1)));
document.querySelector('.next-date').addEventListener('click', () => changeDate(moveDate(selectedDate, 1)));
document.querySelector('#today').addEventListener('click', () => changeDate(localDate()));

function selectPhase(phase) {
  selectedPhase = phase;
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
document.querySelector('.brand').addEventListener('click', (event) => { event.preventDefault(); navigateCategory('dining-room'); search = ''; document.querySelector('#search').value = ''; selectPhase('all'); setStatus('all'); changeDate(localDate()); });

function setStatus(status) {
  selectedStatus = status;
  document.querySelectorAll('[data-status]').forEach((button) => {
    const active = button.dataset.status === status;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  });
  renderSchedule();
}
const editCodeDialog = document.querySelector('#edit-code-dialog');
const editCodeForm = document.querySelector('#edit-code-form');
function requestEdit(action, mode = 'edit') {
  if (!editor) return;
  pendingEdit = action;
  document.querySelector('#edit-code-title').textContent = t(mode === 'add' ? 'Add item?' : mode === 'complete' ? 'Update task?' : 'Edit item?');
  document.querySelector('#edit-code-description').textContent = t(mode === 'add' ? 'Enter the security code to add this item. The code is required every time.' : mode === 'complete' ? 'Enter the security code to change task completion. The code is required every time.' : 'Enter the security code to edit this item. The code is required every time.');
  document.querySelector('#confirm-edit-code').textContent = t(mode === 'add' ? 'Continue to add' : mode === 'complete' ? 'Continue to update' : 'Continue to edit');
  editCodeForm.reset();
  editCodeForm.elements.code.removeAttribute('aria-invalid');
  document.querySelector('#edit-code-error').hidden = true;
  editCodeDialog.showModal();
  editCodeForm.elements.code.focus();
}
for (const id of ['close-edit-code', 'cancel-edit-code']) document.querySelector(`#${id}`).addEventListener('click', () => editCodeDialog.close());
editCodeDialog.addEventListener('close', () => { pendingEdit = null; editCodeForm.reset(); });
editCodeForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = document.querySelector('#confirm-edit-code');
  if (!pendingEdit || button.disabled) return;
  button.disabled = true;
  try {
    if (!await verifyDeletionCode(editCodeForm.elements.code.value)) {
      const error = document.querySelector('#edit-code-error');
      error.textContent = t('Incorrect security code. Try again.');
      error.hidden = false;
      editCodeForm.elements.code.value = '';
      editCodeForm.elements.code.setAttribute('aria-invalid', 'true');
      editCodeForm.elements.code.focus();
      return;
    }
    const action = pendingEdit;
    editCodeDialog.close();
    await action();
  } finally { button.disabled = false; }
});
const assignDialog = document.querySelector('#assign-dialog');
const assignForm = document.querySelector('#assign-form');
function openAssignDialog(id) {
  const task = allTasks().find((item) => item.id === id);
  if (!task) return;
  pendingAssignId = id;
  assignForm.reset();
  assignForm.elements.assignedTo.value = task.assignedTo || '';
  document.querySelector('#assign-task-name').textContent = taskTitle(task);
  document.querySelector('#assign-error').hidden = true;
  assignDialog.showModal();
  assignForm.elements.assignedTo.focus();
}
for (const id of ['close-assign', 'cancel-assign']) document.querySelector(`#${id}`).addEventListener('click', () => assignDialog.close());
assignDialog.addEventListener('close', () => { pendingAssignId = null; assignForm.reset(); });
assignForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!pendingAssignId) return;
  const assignedTo = assignForm.elements.assignedTo.value.trim();
  try {
    store.updateTask(pendingAssignId, { assignedTo });
    assignDialog.close();
    notify(assignedTo ? 'Task assigned.' : 'Assignment removed.');
  } catch (error) {
    document.querySelector('#assign-error').textContent = t(error.message);
    document.querySelector('#assign-error').hidden = false;
  }
});
document.querySelectorAll('[data-status]').forEach((button) => button.addEventListener('click', () => setStatus(button.dataset.status)));
document.querySelector('#search').addEventListener('input', (event) => { search = event.target.value; renderSchedule(); });
document.querySelector('#tasks').addEventListener('change', (event) => {
  if (event.target.matches('[data-task]')) {
    const id = event.target.dataset.task;
    const task = allTasks().find((item) => item.id === id);
    if (!task || !isDue(task, selectedDate)) return;
    const completed = event.target.checked;
    const recordId = completionId(task, selectedHour);
    event.target.checked = !completed;
    requestEdit(() => {
      store.complete(recordId, completed, user?.displayName || user?.email);
      document.querySelector(`[data-task="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    }, 'complete');
  }
});
document.querySelector('#tasks').addEventListener('click', (event) => {
  const assignButton = event.target.closest('[data-assign-task]');
  if (assignButton) { requestEdit(() => openAssignDialog(assignButton.dataset.assignTask)); return; }
  const editButton = event.target.closest('[data-edit-task]');
  if (editButton) { requestEdit(() => openTaskEditor(editButton.dataset.editTask)); return; }
  const button = event.target.closest('[data-delete]');
  if (!button) return;
  const task = allTasks().find((item) => item.id === button.dataset.delete);
  if (!task) return;
  openDeletion('task', task);
});

document.querySelector('#problems-list').addEventListener('click', (event) => {
  const solutionButton = event.target.closest('[data-solution]');
  if (solutionButton) { requestEdit(() => openSolution('problem', solutionButton.dataset.solution)); return; }
  const editButton = event.target.closest('[data-edit-problem]');
  if (editButton) { requestEdit(() => openProblemEditor(editButton.dataset.editProblem)); return; }
  const button = event.target.closest('[data-delete-problem]');
  if (!button) return;
  const problem = visibleProblems(data.problems).find((item) => item.id === button.dataset.deleteProblem);
  if (problem) openDeletion('problem', problem);
});

document.querySelector('#goals-list').addEventListener('click', (event) => {
  const solutionButton = event.target.closest('[data-solution]');
  if (solutionButton) { requestEdit(() => openSolution('goal', solutionButton.dataset.solution)); return; }
  const editButton = event.target.closest('[data-edit-goal]');
  if (editButton) { requestEdit(() => openGoalEditor(editButton.dataset.editGoal)); return; }
  const deleteButton = event.target.closest('[data-delete-goal]');
  if (!deleteButton) return;
  const goal = visibleProblems(data.goals).find((item) => item.id === deleteButton.dataset.deleteGoal);
  if (goal) openDeletion('goal', goal);
});

for (const selector of ['#topics-list', '#promotions-list', '#plans-list']) document.querySelector(selector).addEventListener('click', (event) => {
  const editButton = event.target.closest('[data-edit-topic]');
  if (editButton) { requestEdit(() => openTopicEditor(editButton.dataset.editTopic)); return; }
  const deleteButton = event.target.closest('[data-delete-topic]');
  if (!deleteButton) return;
  const topic = visibleTopics(data.topics).find((item) => item.id === deleteButton.dataset.deleteTopic);
  if (topic) openDeletion('topic', topic);
});

const solutionDialog = document.querySelector('#solution-dialog');
const solutionForm = document.querySelector('#solution-form');
async function openSolution(kind, id) {
  const problem = (kind === 'goal' ? data.goals : data.problems)[id];
  if (!problem || problem.deleted) return;
  solutionKind = kind;
  solutionProblemId = id;
  solutionError = '';
  document.querySelector('#solution-error').hidden = true;
  try {
    document.querySelector('#solution-target').textContent = await contentTranslator.translate(problem.title);
    await fillEditor(solutionForm.elements.solution, problem.solution);
  } catch { notify('Translation unavailable'); return; }
  document.querySelector('#solution-dialog-title').textContent = t(kind === 'goal' ? 'Solution for this goal' : 'Solution for this problem');
  document.querySelector('#solution-resolved-label').textContent = t(kind === 'goal' ? 'Mark this goal as achieved' : 'Mark this problem as resolved');
  solutionForm.elements.resolved.checked = problem.status === 'resolved';
  solutionDialog.showModal();
  solutionForm.elements.solution.focus();
}
for (const id of ['close-solution', 'cancel-solution']) document.querySelector(`#${id}`).addEventListener('click', () => solutionDialog.close());
solutionDialog.addEventListener('close', () => { solutionProblemId = null; solutionForm.reset(); });
solutionForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!solutionProblemId) return;
  try {
    (solutionKind === 'goal' ? store.saveGoalSolution : store.saveSolution)(solutionProblemId, savedValue(solutionForm.elements.solution), solutionForm.elements.resolved.checked, user.displayName || user.email || t('Google account'));
    solutionDialog.close();
    notify('Solution saved.');
  } catch (error) {
    solutionError = error.message;
    document.querySelector('#solution-error').textContent = t(solutionError);
    document.querySelector('#solution-error').hidden = false;
  }
});

function openDeletion(kind, item) {
  if (!editor) return;
  pendingDeletion = { kind, item };
  document.querySelector('#delete-form').reset();
  document.querySelector('#delete-code').removeAttribute('aria-invalid');
  deletionError = '';
  document.querySelector('#delete-error').hidden = true;
  renderDeletion();
  document.querySelector('#delete-dialog').showModal();
  document.querySelector('#delete-code').focus();
}

const deleteDialog = document.querySelector('#delete-dialog');
const deleteForm = document.querySelector('#delete-form');
for (const id of ['close-delete', 'cancel-delete']) document.querySelector(`#${id}`).addEventListener('click', () => deleteDialog.close());
deleteDialog.addEventListener('close', () => { deleteForm.reset(); pendingDeletion = null; deletionError = ''; });
deleteForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!pendingDeletion || document.querySelector('#confirm-delete').disabled) return;
  document.querySelector('#confirm-delete').disabled = true;
  try {
    const { kind, item } = pendingDeletion;
    if (kind === 'topic') await store.removeTopic(item.id, deleteForm.elements.code.value);
    else if (kind === 'goal') await store.removeGoal(item.id, deleteForm.elements.code.value);
    else if (kind === 'problem') await store.removeProblem(item.id, deleteForm.elements.code.value);
    else await store.removeTask(item.id, deleteForm.elements.code.value);
    deleteDialog.close();
    document.querySelector(kind === 'topic' ? item.category === 'restaurant-future-plans' ? '#add-plan' : item.category === 'future-promotions' ? '#add-promotion' : '#add-topic' : kind === 'goal' ? '#add-goal' : kind === 'problem' ? '#add-problem' : scheduleArea === 'back-of-house' ? '#add-boh-task' : '#add-task').focus({ preventScroll: true });
    notify(kind === 'topic' ? 'Topic removed from the list.' : kind === 'goal' ? 'Goal removed from the list.' : kind === 'problem' ? 'Problem removed from the list.' : 'Task removed from your schedule.');
  } catch (error) {
    deletionError = error.message;
    document.querySelector('#delete-error').textContent = t(deletionError);
    document.querySelector('#delete-error').hidden = false;
    deleteForm.elements.code.value = '';
    deleteForm.elements.code.setAttribute('aria-invalid', 'true');
    deleteForm.elements.code.focus();
  } finally { document.querySelector('#confirm-delete').disabled = false; }
});

const problemDialog = document.querySelector('#problem-dialog');
const problemForm = document.querySelector('#problem-form');
function openProblemForm() {
  editingProblemId = null;
  problemForm.reset();
  for (const field of [problemForm.elements.title, problemForm.elements.description]) editableValue(field, '');
  document.querySelector('#problem-dialog-title').textContent = t('Add a restaurant problem');
  document.querySelector('#save-problem').innerHTML = `${icon('plus')} ${t('Add to problems')}`;
  problemError = '';
  document.querySelector('#problem-error').hidden = true;
  problemDialog.showModal();
  problemForm.elements.title.focus();
}
document.querySelector('#add-problem').addEventListener('click', () => requestEdit(openProblemForm, 'add'));
async function openProblemEditor(id) {
  const problem = data.problems[id];
  if (!problem || problem.deleted) return;
  editingProblemId = id;
  try {
    await Promise.all([fillEditor(problemForm.elements.title, problem.title), fillEditor(problemForm.elements.description, problem.description)]);
  } catch { notify('Translation unavailable'); return; }
  document.querySelector('#problem-dialog-title').textContent = t('Edit problem');
  document.querySelector('#save-problem').textContent = t('Save changes');
  problemError = '';
  document.querySelector('#problem-error').hidden = true;
  problemDialog.showModal();
  problemForm.elements.title.focus();
}
for (const id of ['close-problem', 'cancel-problem']) document.querySelector(`#${id}`).addEventListener('click', () => problemDialog.close());
problemDialog.addEventListener('close', () => { editingProblemId = null; });
problemForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(problemForm);
  const problem = {
    id: crypto.randomUUID(), title: savedValue(problemForm.elements.title).trim(), description: savedValue(problemForm.elements.description).trim(),
    reportedAt: Date.now(), reportedBy: (user?.displayName || user?.email || 'Device checklist').slice(0, 100),
  };
  try {
    const wasEditing = !!editingProblemId;
    if (wasEditing) store.updateProblem(editingProblemId, { title: problem.title, description: problem.description });
    else store.addProblem(problem);
    problemDialog.close();
    notify(wasEditing ? 'Problem updated.' : 'Problem added to the list.');
  } catch (error) {
    problemError = error.message;
    document.querySelector('#problem-error').textContent = t(problemError);
    document.querySelector('#problem-error').hidden = false;
  }
});

const goalDialog = document.querySelector('#goal-dialog');
const goalForm = document.querySelector('#goal-form');
function openGoalForm() {
  editingGoalId = null;
  goalForm.reset();
  for (const field of [goalForm.elements.title, goalForm.elements.description]) editableValue(field, '');
  goalError = '';
  document.querySelector('#goal-error').hidden = true;
  document.querySelector('#goal-dialog-title').textContent = t('Add a customer service goal');
  document.querySelector('#save-goal').innerHTML = `${icon('plus')} ${t('Add goal')}`;
  goalDialog.showModal();
  goalForm.elements.title.focus();
}
document.querySelector('#add-goal').addEventListener('click', () => requestEdit(openGoalForm, 'add'));
async function openGoalEditor(id) {
  const goal = data.goals[id];
  if (!goal || goal.deleted) return;
  editingGoalId = id;
  try {
    await Promise.all([fillEditor(goalForm.elements.title, goal.title), fillEditor(goalForm.elements.description, goal.description)]);
  } catch { notify('Translation unavailable'); return; }
  goalError = '';
  document.querySelector('#goal-error').hidden = true;
  document.querySelector('#goal-dialog-title').textContent = t('Edit customer service goal');
  document.querySelector('#save-goal').textContent = t('Save changes');
  goalDialog.showModal();
  goalForm.elements.title.focus();
}
for (const id of ['close-goal', 'cancel-goal']) document.querySelector(`#${id}`).addEventListener('click', () => goalDialog.close());
goalDialog.addEventListener('close', () => { editingGoalId = null; goalForm.reset(); });
goalForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = savedValue(goalForm.elements.title).trim();
  const description = savedValue(goalForm.elements.description).trim();
  const wasEditing = !!editingGoalId;
  try {
    if (wasEditing) store.updateGoal(editingGoalId, { title, description });
    else store.addGoal({ id: crypto.randomUUID(), title, description, reportedAt: Date.now(), reportedBy: (user?.displayName || user?.email || 'Device checklist').slice(0, 100) });
    goalDialog.close();
    notify(wasEditing ? 'Goal updated.' : 'Goal added to the list.');
  } catch (error) {
    goalError = error.message;
    document.querySelector('#goal-error').textContent = t(goalError);
    document.querySelector('#goal-error').hidden = false;
  }
});

const topicDialog = document.querySelector('#topic-dialog');
const topicForm = document.querySelector('#topic-form');
let topicCategory = 'team-morale';
function updatePlanWordCount() {
  const counter = document.querySelector('#plan-word-count');
  if (topicCategory !== 'restaurant-future-plans') { counter.hidden = true; document.querySelector('#save-topic').disabled = false; return; }
  const remaining = PLAN_WORD_LIMIT - countWords(savedValue(topicForm.elements.body));
  counter.hidden = false;
  counter.textContent = remaining < 0
    ? t(Math.abs(remaining) === 1 ? '1 word over limit' : '{count} words over limit', { count: Math.abs(remaining).toLocaleString(locale()) })
    : t(remaining === 1 ? '1 word left' : '{count} words left', { count: remaining.toLocaleString(locale()) });
  counter.classList.toggle('over-limit', remaining < 0);
  document.querySelector('#save-topic').disabled = remaining < 0;
}
function configureTopicForm(editing) {
  const plans = topicCategory === 'restaurant-future-plans';
  document.querySelector('#topic-title-label').textContent = t(plans ? 'Plan title' : 'Topic title');
  document.querySelector('#topic-body-label').textContent = t(plans ? 'Comments' : 'Topic details');
  topicForm.elements.body.maxLength = plans ? 100000 : 3000;
  topicForm.elements.body.rows = plans ? 14 : 9;
  topicForm.elements.body.placeholder = t(plans ? 'Write comments about this plan.' : 'Write a few paragraphs about this topic.');
  const heading = plans ? editing ? 'Edit restaurant future plan' : 'Add a restaurant future plan'
    : topicCategory === 'future-promotions' ? editing ? 'Edit future promotion topic' : 'Add a future promotion topic'
      : editing ? 'Edit team morale topic' : 'Add a team morale topic';
  document.querySelector('#topic-dialog-title').textContent = t(heading);
  document.querySelector('#save-topic').textContent = t(editing ? 'Save changes' : plans ? 'Add plan' : 'Add topic');
  updatePlanWordCount();
}
topicForm.elements.body.addEventListener('input', updatePlanWordCount);
function openNewTopic(category) {
  topicCategory = category;
  editingTopicId = null;
  topicForm.reset();
  for (const field of [topicForm.elements.title, topicForm.elements.body]) editableValue(field, '');
  topicError = '';
  document.querySelector('#topic-error').hidden = true;
  configureTopicForm(false);
  topicDialog.showModal();
  topicForm.elements.title.focus();
}
for (const [selector, category] of [['#add-topic', 'team-morale'], ['#add-promotion', 'future-promotions'], ['#add-plan', 'restaurant-future-plans']]) document.querySelector(selector).addEventListener('click', () => {
  requestEdit(() => openNewTopic(category), 'add');
});
async function openTopicEditor(id) {
  const topic = data.topics[id];
  if (!topic || topic.deleted) return;
  editingTopicId = id;
  topicCategory = topic.category || 'team-morale';
  try {
    await Promise.all([fillEditor(topicForm.elements.title, topic.title), fillEditor(topicForm.elements.body, topic.body)]);
  } catch { notify('Translation unavailable'); return; }
  topicError = '';
  document.querySelector('#topic-error').hidden = true;
  configureTopicForm(true);
  topicDialog.showModal();
  topicForm.elements.title.focus();
}
for (const id of ['close-topic', 'cancel-topic']) document.querySelector(`#${id}`).addEventListener('click', () => topicDialog.close());
topicDialog.addEventListener('close', () => { editingTopicId = null; topicForm.reset(); });
topicForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = savedValue(topicForm.elements.title).trim();
  const body = savedValue(topicForm.elements.body).trim();
  const wasEditing = !!editingTopicId;
  try {
    if (topicCategory === 'restaurant-future-plans' && countWords(body) > PLAN_WORD_LIMIT) throw new Error('Keep comments to 2,000 words or fewer.');
    if (wasEditing) store.updateTopic(editingTopicId, { title, body });
    else store.addTopic({ id: crypto.randomUUID(), title, body, category: topicCategory, createdAt: Date.now() });
    topicDialog.close();
    notify(wasEditing ? 'Topic updated.' : 'Topic added to the list.');
  } catch (error) {
    topicError = error.message;
    document.querySelector('#topic-error').textContent = t(topicError);
    document.querySelector('#topic-error').hidden = false;
  }
});

const dialog = document.querySelector('#task-dialog');
const form = document.querySelector('#task-form');
function updateStartsNote() {
  document.querySelector('#starts-note').textContent = t('This routine starts on {date}.', { date: parseDate(selectedDate).toLocaleDateString(locale(), { month: 'short', day: 'numeric', year: 'numeric' }) });
}
function openTaskForm() {
  editingTaskId = null;
  form.reset();
  document.querySelector('#task-dialog .eyebrow').textContent = t(scheduleArea === 'back-of-house' ? 'BACK OF HOUSE' : 'DINING ROOM');
  for (const field of [form.elements.title, form.elements.description]) editableValue(field, '');
  document.querySelector('#task-dialog-title').textContent = t('A new little routine');
  document.querySelector('#save-task').innerHTML = `${icon('plus')} ${t('Add to schedule')}`;
  form.elements.phase.value = selectedPhase === 'all' ? 'opening' : selectedPhase;
  form.elements.frequency.value = selectedPhase === 'weekly' ? 'weekly' : 'daily';
  form.elements.weekday.value = parseDate(selectedDate).getDay();
  document.querySelector('#weekday-label').hidden = form.elements.frequency.value !== 'weekly';
  document.querySelector('#starts-note').hidden = false;
  updateStartsNote();
  document.querySelector('#form-error').hidden = true;
  taskError = '';
  dialog.showModal();
  form.elements.title.focus();
}
for (const id of ['add-task', 'add-boh-task']) document.querySelector(`#${id}`).addEventListener('click', () => requestEdit(openTaskForm, 'add'));
async function openTaskEditor(id) {
  const task = allTasks().find((item) => item.id === id);
  if (!task) return;
  editingTaskId = id;
  document.querySelector('#task-dialog .eyebrow').textContent = t(scheduleArea === 'back-of-house' ? 'BACK OF HOUSE' : 'DINING ROOM');
  try {
    await Promise.all([fillEditor(form.elements.title, task.title), fillEditor(form.elements.description, task.description)]);
  } catch { notify('Translation unavailable'); return; }
  form.elements.phase.value = task.phase;
  form.elements.minutes.value = task.minutes;
  form.elements.frequency.value = task.frequency;
  form.elements.weekday.value = task.weekday;
  document.querySelector('#weekday-label').hidden = task.frequency !== 'weekly';
  document.querySelector('#task-dialog-title').textContent = t('Edit cleaning task');
  document.querySelector('#save-task').textContent = t('Save changes');
  taskError = '';
  document.querySelector('#form-error').hidden = true;
  document.querySelector('#starts-note').hidden = true;
  dialog.showModal();
  form.elements.title.focus();
}
form.elements.phase.addEventListener('change', () => {
  if (form.elements.phase.value === 'weekly') {
    form.elements.frequency.value = 'weekly';
    document.querySelector('#weekday-label').hidden = false;
  }
});
form.elements.frequency.addEventListener('change', () => {
  document.querySelector('#weekday-label').hidden = form.elements.frequency.value !== 'weekly';
  if (form.elements.frequency.value !== 'weekly' && form.elements.phase.value === 'weekly') form.elements.phase.value = 'opening';
});
for (const id of ['close-dialog', 'cancel-task']) document.querySelector(`#${id}`).addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { editingTaskId = null; });
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = new FormData(form);
  const task = { id: crypto.randomUUID(), title: savedValue(form.elements.title).trim(), description: savedValue(form.elements.description).trim(), phase: fields.get('phase'), minutes: Number(fields.get('minutes')), frequency: fields.get('frequency'), weekday: Number(fields.get('weekday')), startsOn: selectedDate, area: scheduleArea, custom: true };
  try {
    const wasEditing = !!editingTaskId;
    if (wasEditing) store.updateTask(editingTaskId, { title: task.title, description: task.description, phase: task.phase, minutes: task.minutes, frequency: task.frequency, weekday: task.weekday });
    else store.addTask(task);
    search = '';
    document.querySelector('#search').value = '';
    setStatus('all');
    selectPhase(task.phase);
    dialog.close();
    notify(wasEditing ? 'Cleaning task updated.' : 'Your new task is on the schedule.');
  } catch (error) {
    taskError = error.message;
    document.querySelector('#form-error').textContent = t(error.message);
    document.querySelector('#form-error').hidden = false;
  }
});
document.querySelector('#notification button').addEventListener('click', () => { document.querySelector('#notification').hidden = true; });
document.querySelector('#sync-retry').addEventListener('click', () => store.retry());
window.addEventListener('online', () => { if (user) store.retry(); contentTranslator.retry(); });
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
  const currentHour = new Date().getHours();
  if (currentHour !== lastHour) {
    if (selectedDate === today && selectedHour === lastHour) {
      selectedHour = currentHour;
      renderSchedule();
    }
    lastHour = currentHour;
  }
}

document.querySelectorAll('[data-language]').forEach((button) => button.addEventListener('click', () => {
  setLanguage(button.dataset.language);
  if (getLanguage() === 'es') contentTranslator.retry();
  updateLanguage();
}));
updateLanguage();
