import { PHASES, WEEKDAYS } from './schedule.js';
import { CATEGORIES } from './categories.js';
import { FOOD_ART } from './food-art.js';
import { APP_NAME } from './branding.js';

const paths = {
  sparkles: '<path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z"/><path d="m20 2 .5 1.5L22 4l-1.5.5L20 6l-.5-1.5L18 4l1.5-.5L20 2Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  coffee: '<path d="M4 9h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9Zm13 1h1a3 3 0 0 1 0 6h-1M7 3v2m4-2v2m4-2v2"/>',
  moon: '<path d="M20.9 13.1A9 9 0 0 1 10.9 3a9 9 0 1 0 10 10.1Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18m-12 5h.01m4 0h.01m4 0h.01"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  logout: '<path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4m6-13 5 5-5 5m-7-5h12"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  leaf: '<path d="M20 3C10 2 3 7 5 14c2 7 15 5 15-11ZM4 21l10-11"/>',
  alert: '<path d="m10.3 4-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.sparkles}</svg>`;
export const googleIcon = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.6h3.3c1.9-1.7 2.9-4.3 2.9-7.5Z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3v2.6A10 10 0 0 0 12 22Z"/><path fill="#fbbc05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3a10 10 0 0 0 0 9l3.4-2.6Z"/><path fill="#ea4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-9 5.5l3.4 2.6A6 6 0 0 1 12 6Z"/></svg>';
export const escape = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));


export function pageTemplate(date) {
  return `
  <aside class="sidebar" id="workspace-sidebar">
    <a class="brand" href="#" aria-label="${APP_NAME} home"><img class="brand-logo" src="${import.meta.env.BASE_URL}images/restaurant-management-emblem.png" alt="" width="58" height="58"><span class="brand-name">${APP_NAME}</span></a>
    <button class="icon-button sidebar-close" type="button" aria-label="Close categories">${icon('close')}</button>
    <div class="workspace"><span class="workspace-icon">${icon('coffee')}</span><span><strong>Restaurant workspace</strong><small>The details make the difference.</small></span></div>
    <p class="nav-label">WORKSPACE</p>
    <nav class="category-tabs" role="tablist" aria-orientation="vertical" aria-label="Restaurant categories">${CATEGORIES.map((category, index) => `<a class="nav-item" id="category-tab-${category.id}" href="#${category.id}" data-category-link="${category.id}" role="tab" aria-label="${category.label}" aria-selected="${index === 0}" aria-controls="category-panel-${category.id}" tabindex="${index === 0 ? 0 : -1}">${icon(category.icon)} <span>${category.label}</span></a>`).join('')}</nav>
    <div class="sidebar-note">${icon('leaf')}<p>A little care.<br><strong>A better every day.</strong></p><span>Keep your space guest-ready,<br>one task at a time.</span></div>
    <div class="sidebar-footer"><span class="connection-dot"></span> ${APP_NAME}</div>
  </aside>
  <div class="sidebar-backdrop" hidden></div>
  <div class="main-shell">
    <header class="topbar"><button class="button sidebar-open" type="button" aria-controls="workspace-sidebar" aria-expanded="false">${icon('menu')} Categories</button><div class="breadcrumb">Workspace ${icon('chevron')} <strong id="current-category">Dining room</strong></div><div class="topbar-actions"><div class="language-toggle" role="group" aria-label="English / Español"><button type="button" data-language="en" lang="en" aria-pressed="true">English</button><button type="button" data-language="es" lang="es" aria-pressed="false">Español</button></div><div id="account" class="account"></div></div></header>
    <main>
      <div id="category-panel-dining-room" data-category-panel="dining-room" role="tabpanel" aria-labelledby="category-tab-dining-room">
      <div class="page-intro"><div><p class="eyebrow">A LITTLE CARE GOES A LONG WAY</p><h1>Dining room</h1><p class="muted">A fresh space for every guest, every day.</p></div><button class="button primary" id="add-task">${icon('plus')} Add task</button></div>
      <section class="welcome-card" aria-labelledby="welcome-title"><div class="welcome-copy"><span class="pill">${icon('sparkles')} THE DAILY RESET</span><h2 id="welcome-title">A clean room.<br>A great first impression.</h2><p>Small routines, thoughtful details.<br>Let’s get the dining room ready for a great service.</p><a href="#schedule" class="text-link">Your cleaning schedule ${icon('arrow')}</a></div><img class="food-hero-art" src="${import.meta.env.BASE_URL}art/restaurant-spread.webp" alt="Illustrated restaurant favorites" width="1200" height="675"></section>
      <div class="food-art-strip" role="region" aria-label="Restaurant favorites">${FOOD_ART.map(([file, title]) => `<figure><img src="${import.meta.env.BASE_URL}art/${file}.webp" alt="${title}" width="320" height="210" loading="lazy"><figcaption>${title}</figcaption></figure>`).join('')}</div>
      <div id="dining-room-schedule-host"><div id="shared-schedule">
      <section class="stats" aria-label="Daily progress">${[['grid', 'sage', 'Scheduled tasks', 'total-count', 'for this day'], ['check', 'mint', 'Completed', 'done-count', 'a fresh start'], ['clock', 'sand', 'Still to do', 'remaining-count', 'one at a time']].map(([symbol, color, title, id, hint]) => `<div class="stat"><span class="stat-icon ${color}">${icon(symbol)}</span><div><span class="stat-label">${title}</span><strong id="${id}">0 <small>${hint}</small></strong></div></div>`).join('')}</section>
      <section id="schedule" class="schedule-section" aria-labelledby="schedule-title">
        <div class="section-heading"><div><h2 id="schedule-title">Cleaning schedule</h2><p class="muted" id="date-description"></p></div><div class="date-controls"><button class="icon-button previous-date" aria-label="Previous day">${icon('chevron')}</button><label class="date-picker">${icon('calendar')}<input type="date" id="schedule-date" aria-label="Schedule date" value="${date}" min="2020-01-01" max="2099-12-31"></label><button class="icon-button next-date" aria-label="Next day">${icon('chevron')}</button><button class="button today-button" id="today">Today</button></div></div>
        <div class="hour-controls" id="hour-controls" hidden><label>Hour <select id="schedule-hour" aria-label="Hour"></select></label><p>Hourly tasks are recorded separately for each selected hour.</p></div>
        <div class="phase-tabs" role="tablist" aria-label="Cleaning phase"><button class="phase-tab active" data-phase="all" role="tab" aria-selected="true">All tasks <span></span></button>${PHASES.map((phase) => `<button class="phase-tab" data-phase="${phase.id}" role="tab" aria-selected="false">${icon(phase.icon)} ${phase.label} <span></span></button>`).join('')}</div>
        <div class="schedule-card"><div class="list-toolbar"><div class="status-filters" role="group" aria-label="Task status"><button class="status-filter active" data-status="all" aria-pressed="true">All</button><button class="status-filter" data-status="todo" aria-pressed="false">To do</button><button class="status-filter" data-status="done" aria-pressed="false">Completed</button></div><label class="search">${icon('search')}<input type="search" id="search" placeholder="Find a task…" aria-label="Find a task"></label></div>
        <div class="progress-header"><span id="progress-description"></span><span id="progress-percent"></span></div><div class="progress-track" role="progressbar" aria-label="Daily task completion" aria-valuemin="0" aria-valuemax="100"><div id="progress-fill"></div></div>
        <div id="tasks" role="tabpanel" aria-label="Cleaning tasks"></div><div class="list-footer"><span>${icon('calendar')} Daily routines repeat each day. Weekly tasks follow their scheduled day.</span><span id="save-status" role="status"></span></div></div>
      </section></div></div>
      <div class="bottom-note">${icon('leaf')} A welcoming restaurant starts with the little things.</div>
      </div>
      <div id="category-panel-back-of-house" data-category-panel="back-of-house" role="tabpanel" aria-labelledby="category-tab-back-of-house" hidden>
        <div class="page-intro"><div><p class="eyebrow">BACK OF HOUSE</p><h1>Back of house</h1><p class="muted">Keep kitchen and prep area cleaning on schedule.</p></div><button class="button primary" id="add-boh-task">${icon('plus')} Add task</button></div>
        <div id="back-of-house-schedule-host"></div>
      </div>
      <div id="category-panel-problems" data-category-panel="problems" role="tabpanel" aria-labelledby="category-tab-problems" hidden>
      <section id="problems-content" class="problems-section" aria-labelledby="problems-title">
        <div class="page-intro"><div><h1 id="problems-title">Current known problems</h1><p class="muted">Keep track of issues that need attention around the restaurant.</p></div><button class="button primary" id="add-problem">${icon('plus')} Add problem</button></div>
        <div class="schedule-card"><div class="problems-summary"><span class="problem-indicator">${icon('alert')}</span><span id="problem-count" role="status"></span></div><div id="problems-list"></div><div class="list-footer"><span>Problems stay on this list until removed.</span><span id="problem-save-status" role="status"></span></div></div>
      </section>
      </div>
      <div id="category-panel-customer-service-goals" data-category-panel="customer-service-goals" role="tabpanel" aria-labelledby="category-tab-customer-service-goals" hidden>
      <section class="problems-section" aria-labelledby="goals-title">
        <div class="page-intro"><div><h1 id="goals-title">Customer Service Goals</h1><p class="muted">Track ways to make every guest's visit better.</p></div><button class="button primary" id="add-goal">${icon('plus')} Add goal</button></div>
        <div class="schedule-card"><div class="problems-summary"><span class="problem-indicator">${icon('check')}</span><span id="goal-count" role="status"></span></div><div id="goals-list"></div><div class="list-footer"><span>Goals stay on this list until removed.</span><span id="goal-save-status" role="status"></span></div></div>
      </section>
      </div>
      <div id="category-panel-team-morale" data-category-panel="team-morale" role="tabpanel" aria-labelledby="category-tab-team-morale" hidden>
      <section class="problems-section" aria-labelledby="morale-title">
        <div class="page-intro"><div><h1 id="morale-title">Team Morale</h1><p class="muted">Write down ideas and updates about team morale.</p></div><button class="button primary" id="add-topic">${icon('plus')} Add topic</button></div>
        <div class="schedule-card"><div class="problems-summary"><span class="problem-indicator">${icon('sparkles')}</span><span id="topic-count" role="status"></span></div><div id="topics-list"></div></div>
      </section>
      </div>
      <div id="category-panel-future-promotions" data-category-panel="future-promotions" role="tabpanel" aria-labelledby="category-tab-future-promotions" hidden>
      <section class="problems-section" aria-labelledby="promotions-title">
        <div class="page-intro"><div><h1 id="promotions-title">Future Promotions</h1><p class="muted">Plan upcoming promotions and share the details.</p></div><button class="button primary" id="add-promotion">${icon('plus')} Add topic</button></div>
        <div class="schedule-card"><div class="problems-summary"><span class="problem-indicator">${icon('sparkles')}</span><span id="promotion-count" role="status"></span></div><div id="promotions-list"></div></div>
      </section>
      </div>
      <div id="category-panel-restaurant-future-plans" data-category-panel="restaurant-future-plans" role="tabpanel" aria-labelledby="category-tab-restaurant-future-plans" hidden>
      <section class="problems-section" aria-labelledby="plans-title">
        <div class="page-intro"><div><h1 id="plans-title">Restaurant Future Plans</h1><p class="muted">Record plans for the restaurant and add comments under each title.</p></div><button class="button primary" id="add-plan">${icon('plus')} Add plan</button></div>
        <div class="schedule-card"><div class="problems-summary"><span class="problem-indicator">${icon('calendar')}</span><span id="plan-count" role="status"></span></div><div id="plans-list"></div></div>
      </section>
      </div>
    </main>
    <footer class="page-footer"><span>${APP_NAME} <span class="footer-divider">/</span> A cleaner space. A better service.</span><button class="text-button" id="sync-retry" hidden>Retry account sync</button></footer>
  </div>
  <div id="notification" class="notification" role="status" hidden><span></span><button class="icon-button" aria-label="Dismiss notification">${icon('close')}</button></div>
  <dialog id="edit-code-dialog" aria-labelledby="edit-code-title"><form id="edit-code-form"><div class="dialog-heading"><h2 id="edit-code-title">Edit item?</h2><button type="button" class="icon-button" id="close-edit-code" aria-label="Close edit confirmation">${icon('close')}</button></div><p class="muted" id="edit-code-description">Enter the security code to edit this item. The code is required every time.</p><label>Security code<input name="code" type="password" required autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="edit-code-error"></label><p id="edit-code-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-edit-code">Cancel</button><button type="submit" class="button primary" id="confirm-edit-code">Continue to edit</button></div></form></dialog>
  <dialog id="assign-dialog" aria-labelledby="assign-dialog-title"><form id="assign-form"><div class="dialog-heading"><h2 id="assign-dialog-title">Assign task</h2><button type="button" class="icon-button" id="close-assign" aria-label="Close assignment form">${icon('close')}</button></div><p id="assign-task-name"></p><label>Teammate name<input name="assignedTo" maxlength="100" autocomplete="off"></label><p class="muted">Leave the name empty to remove the assignment.</p><p id="assign-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-assign">Cancel</button><button type="submit" class="button primary">Save assignment</button></div></form></dialog>
  <dialog id="delete-dialog" aria-labelledby="delete-dialog-title"><form id="delete-form"><div class="dialog-heading"><h2 id="delete-dialog-title">Delete task?</h2><button type="button" class="icon-button" id="close-delete" aria-label="Close delete confirmation">${icon('close')}</button></div><p id="delete-task-name"></p><p class="muted" id="delete-description">Enter the security code to remove this task from the schedule. The code is required every time.</p><label>Security code<input id="delete-code" name="code" type="password" required autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="delete-error"></label><p id="delete-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-delete">Cancel</button><button type="submit" class="button danger" id="confirm-delete">${icon('trash')} Delete task</button></div></form></dialog>
  <dialog id="problem-dialog" aria-labelledby="problem-dialog-title"><form id="problem-form"><div class="dialog-heading"><div><p class="eyebrow">RESTAURANT</p><h2 id="problem-dialog-title">Add a restaurant problem</h2></div><button type="button" class="icon-button" id="close-problem" aria-label="Close problem form">${icon('close')}</button></div><p class="muted">Record what needs attention so it stays on the list until it is removed.</p><label>Problem name<input name="title" placeholder="e.g. Loose handle on the entrance door" required maxlength="100"></label><label>Details <span class="optional">(optional)</span><textarea name="description" placeholder="Describe the problem and where it is." maxlength="300" rows="4"></textarea></label><p id="problem-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-problem">Cancel</button><button type="submit" class="button primary" id="save-problem">${icon('plus')} Add to problems</button></div></form></dialog>
  <dialog id="goal-dialog" aria-labelledby="goal-dialog-title"><form id="goal-form"><div class="dialog-heading"><h2 id="goal-dialog-title">Add a customer service goal</h2><button type="button" class="icon-button" id="close-goal" aria-label="Close goal form">${icon('close')}</button></div><label>Goal name<input name="title" required maxlength="100"></label><label>About this goal <span class="optional">(optional)</span><textarea name="description" maxlength="300" rows="4"></textarea></label><p id="goal-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-goal">Cancel</button><button type="submit" class="button primary" id="save-goal">${icon('plus')} Add goal</button></div></form></dialog>
  <dialog id="topic-dialog" aria-labelledby="topic-dialog-title"><form id="topic-form"><div class="dialog-heading"><h2 id="topic-dialog-title">Add a team morale topic</h2><button type="button" class="icon-button" id="close-topic" aria-label="Close topic form">${icon('close')}</button></div><label><span id="topic-title-label">Topic title</span><input name="title" required maxlength="120"></label><label><span id="topic-body-label">Topic details</span> <span class="optional" id="topic-optional">(optional)</span><textarea name="body" maxlength="3000" rows="9" placeholder="Write a few paragraphs about this topic." aria-describedby="plan-word-count"></textarea></label><p id="plan-word-count" class="form-note" role="status" aria-live="polite" hidden></p><p id="topic-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-topic">Cancel</button><button type="submit" class="button primary" id="save-topic">${icon('plus')} Add topic</button></div></form></dialog>
  <dialog id="solution-dialog" aria-labelledby="solution-dialog-title"><form id="solution-form"><div class="dialog-heading"><h2 id="solution-dialog-title">Solution for this problem</h2><button type="button" class="icon-button" id="close-solution" aria-label="Close solution form">${icon('close')}</button></div><p id="solution-target"></p><label>Solution<textarea name="solution" maxlength="1000" rows="5" placeholder="Describe the fix or next steps."></textarea></label><label class="checkbox-label"><input name="resolved" type="checkbox"><span id="solution-resolved-label">Mark this problem as resolved</span></label><p id="solution-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-solution">Cancel</button><button type="submit" class="button primary">${icon('check')} Save solution</button></div></form></dialog>
  <dialog id="task-dialog" aria-labelledby="task-dialog-title"><form id="task-form"><div class="dialog-heading"><div><p class="eyebrow">DINING ROOM</p><h2 id="task-dialog-title">A new little routine</h2></div><button type="button" class="icon-button" id="close-dialog" aria-label="Close task form">${icon('close')}</button></div><p class="muted">Add a cleaning task to your schedule.</p>
    <label>Task name<input name="title" placeholder="e.g. Polish the entrance handles" required maxlength="100"></label><label>Instructions <span class="optional">(optional)</span><textarea name="description" placeholder="What needs to be done?" maxlength="300" rows="3"></textarea></label>
    <div class="form-row"><label>Cleaning phase<select name="phase" aria-label="Cleaning phase">${PHASES.map((phase) => `<option value="${phase.id}">${phase.label}</option>`).join('')}</select></label><label>Estimated minutes<input name="minutes" type="number" min="1" max="180" value="5" required></label></div>
    <div class="form-row"><label>Repeats<select name="frequency" aria-label="Repeats"><option value="hourly">Every hour</option><option value="daily" selected>Every day</option><option value="weekly">Every week</option></select></label><label id="weekday-label" hidden>On<select name="weekday" aria-label="On">${WEEKDAYS.map((day, index) => `<option value="${index}">${day}</option>`).join('')}</select></label></div>
    <p class="form-note" id="starts-note"></p><p id="form-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" id="cancel-task">Cancel</button><button type="submit" class="button primary" id="save-task">${icon('plus')} Add to schedule</button></div></form></dialog>`;
}
