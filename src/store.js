import { getFirestore, connectFirestoreEmulator, collection, doc, getDocsFromServer, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { app, useEmulators } from './firebase.js';
import { validateTask, visibleTasks } from './schedule.js';
import { verifyDeletionCode } from './deletion.js';
import { validateProblem, visibleProblems } from './problems.js';
import { validateTopic, visibleTopics } from './topics.js';
import { canEditRestaurant } from './access.js';

const db = getFirestore(app);
if (useEmulators) connectFirestoreEmulator(db, '127.0.0.1', 8080);
const fresh = () => ({ tasks: {}, problems: {}, goals: {}, topics: {}, completions: {}, pending: {} });
const SYNC_COLLECTIONS = 5;

const SHARED_ROOT = 'restaurants/main';
const SHARED_KEY = 'bk-w-app:shared:v1';

// Signed-in staff share one restaurant cache and database workspace.
export function createStore({ storage, onChange, onStatus }) {
  let uid = null;
  let editor = false;
  let key;
  let state = fresh();
  let date;
  let generation = 0;
  let unsubscribers = [];
  let flushing = null;
  let blocked = false;
  let localAvailable = true;
  let loaded = new Set();
  let subscription = 0;
  let syncTimeout;
  let migrationSource = null;
  let migrationDone = true;
  let migrationRunning = false;

  // Access to localStorage itself can throw in a restricted browser.
  if (!storage) {
    try { storage = globalThis.localStorage; } catch { /* Report the failure when saving. */ }
  }

  function persist() {
    try {
      storage.setItem(key, JSON.stringify(state));
      localAvailable = true;
    } catch {
      localAvailable = false;
      onStatus('memory', 'Device storage is unavailable. Keep this page open until your changes sync.');
    }
  }

  function reportLocal() {
    onStatus(localAvailable ? 'local' : 'memory', localAvailable ? 'Saved on this device' : 'Changes are only saved while this page stays open');
  }

  function syncError() {
    blocked = true;
    onStatus('error', localAvailable
      ? 'Posts are only on this device. Restaurant sync failed; use Retry sync.'
      : 'Account sync and device storage are unavailable. Keep this page open to retain your changes.');
  }

  function reportSynced() {
    if (migrationDone && !Object.keys(state.pending).length && loaded.size === SYNC_COLLECTIONS) {
      onStatus('synced', 'Saved to the restaurant workspace');
    }
  }

  function emit() { onChange(state); }

  function subscribe() {
    clearTimeout(syncTimeout);
    const ownSubscription = ++subscription;
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    unsubscribers = [];
    loaded = new Set();
    if (!uid) { reportLocal(); return; }
    if (blocked) { syncError(); return; }
    onStatus('syncing', 'Connecting to your account…');
    const ownGeneration = generation;
    const selectedDate = date;
    syncTimeout = setTimeout(() => {
      if (subscription === ownSubscription && (loaded.size < SYNC_COLLECTIONS || Object.keys(state.pending).length)) {
        onStatus('local', localAvailable
          ? 'Saved on this device. Waiting for account sync; check your connection or Firebase setup.'
          : 'Account sync is unavailable. Keep this page open to retain your changes.');
      }
    }, 8000);
    const paths = [
      { name: 'tasks', path: `${SHARED_ROOT}/cleaningTasks`, apply: (items) => { state.tasks = items; } },
      { name: 'problems', path: `${SHARED_ROOT}/problems`, apply: (items) => { state.problems = items; } },
      { name: 'goals', path: `${SHARED_ROOT}/goals`, apply: (items) => { state.goals = items; } },
      { name: 'topics', path: `${SHARED_ROOT}/moraleTopics`, apply: (items) => { state.topics = items; } },
      { name: `days/${selectedDate}/completions`, path: `${SHARED_ROOT}/days/${selectedDate}/completions`, apply: (items) => { state.completions[selectedDate] = items; } },
    ];
    for (const { name, path, apply } of paths) {
      unsubscribers.push(onSnapshot(collection(db, path), { includeMetadataChanges: true }, (snapshot) => {
        if (generation !== ownGeneration || subscription !== ownSubscription || snapshot.metadata.fromCache) return;
        const items = Object.fromEntries(snapshot.docs.map((item) => [item.id, item.data()]));
        // Pending local records take precedence until the server acknowledges them.
        for (const [pendingPath, mutation] of Object.entries(state.pending)) {
          const prefix = `${name}/`;
          if (pendingPath.startsWith(prefix)) {
            const id = pendingPath.slice(prefix.length);
            if (mutation.data === null) delete items[id];
            else items[id] = mutation.data;
          }
        }
        if (editor && !migrationDone) {
          for (const [localPath, record] of migrationSource || []) {
            const prefix = `${name}/`;
            if (localPath.startsWith(prefix)) {
              const id = localPath.slice(prefix.length);
              if (!Object.hasOwn(items, id)) items[id] = record;
            }
          }
        }
        apply(items);
        loaded.add(name);
        persist();
        emit();
        reportSynced();
      }, () => {
        if (generation === ownGeneration && subscription === ownSubscription) syncError();
      }));
    }
    void flush();
    void migrateLegacyAccount(ownGeneration);
  }

  function remotePath(path) {
    return `${SHARED_ROOT}/${path.startsWith('tasks/') ? path.replace('tasks/', 'cleaningTasks/') : path.startsWith('topics/') ? path.replace('topics/', 'moraleTopics/') : path}`;
  }

  async function flush() {
    if (!uid || flushing || blocked) return;
    const token = {};
    flushing = token;
    const ownGeneration = generation;
    try {
      for (const [path, mutation] of Object.entries(state.pending)) {
        if (generation !== ownGeneration) break;
        onStatus('syncing', 'Saving to your account…');
        const reference = doc(db, remotePath(path));
        if (mutation.data === null) await deleteDoc(reference);
        else await setDoc(reference, mutation.data);
        if (generation !== ownGeneration) break;
        if (state.pending[path]?.id === mutation.id) delete state.pending[path];
        persist();
      }
      if (generation === ownGeneration) reportSynced();
    } catch {
      if (generation === ownGeneration) syncError();
    } finally {
      if (flushing === token) {
        flushing = null;
        if (Object.keys(state.pending).length && !blocked && uid) void flush();
      }
    }
  }

  function queue(path, data) {
    if (!editor) throw new Error('Only the restaurant owner can make changes.');
    if (uid) state.pending[path] = { id: crypto.randomUUID(), data };
    persist();
    emit();
    if (uid) void flush();
    else reportLocal();
  }

  function recordsToImport(cached, old) {
    const records = new Map();
    for (const source of [old, cached]) {
      if (!source || typeof source !== 'object') continue;
      for (const name of ['tasks', 'problems', 'goals', 'topics']) {
        for (const [id, record] of Object.entries(source[name] || {})) {
          if (record && typeof record === 'object') records.set(`${name}/${id}`, record);
        }
      }
      for (const [day, completions] of Object.entries(source.completions || {})) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
        for (const [id, record] of Object.entries(completions || {})) {
          if (record && typeof record === 'object') records.set(`days/${day}/completions/${id}`, record);
        }
      }
    }
    return records;
  }

  async function migrateLegacyAccount(ownGeneration) {
    if (migrationDone || migrationRunning || !editor || !migrationSource?.size || blocked) return;
    migrationRunning = true;
    onStatus('syncing', 'Uploading earlier posts to the restaurant workspace…');
    try {
      const paths = new Map();
      for (const path of migrationSource.keys()) {
        const collectionPath = remotePath(path).slice(0, remotePath(path).lastIndexOf('/'));
        if (!paths.has(collectionPath)) paths.set(collectionPath, new Set());
        paths.get(collectionPath).add(path);
      }
      for (const [collectionPath, localPaths] of paths) {
        const snapshot = await getDocsFromServer(collection(db, collectionPath));
        if (generation !== ownGeneration) return;
        if (blocked) throw new Error('Sync is unavailable.');
        const serverIds = new Set(snapshot.docs.map((item) => item.id));
        for (const path of localPaths) {
          const id = path.slice(path.lastIndexOf('/') + 1);
          if (serverIds.has(id) || state.pending[path]) continue;
          await setDoc(doc(db, remotePath(path)), migrationSource.get(path));
          if (generation !== ownGeneration) return;
        }
      }
      if (generation !== ownGeneration) return;
      if (blocked) throw new Error('Sync is unavailable.');
      migrationDone = true;
      if (!Object.keys(state.pending).length) {
        try { storage.setItem(`bk-w-app:shared-imported:v2:${uid}`, '1'); } catch { /* Verify again next visit. */ }
      }
      reportSynced();
    } catch {
      if (generation === ownGeneration) syncError();
    } finally {
      migrationRunning = false;
    }
  }

  return {
    setAccount(user, selectedDate) {
      generation++;
      flushing = null;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      unsubscribers = [];
      uid = user?.uid ?? null;
      editor = canEditRestaurant(user);
      key = uid ? SHARED_KEY : 'bk-w-app:cleaning:v1:device';
      date = selectedDate;
      blocked = false;
      localAvailable = true;
      try {
        const cached = JSON.parse(storage.getItem(key) || 'null');
        state = cached && typeof cached.tasks === 'object' && cached.tasks !== null
          && typeof cached.completions === 'object' && cached.completions !== null
          && typeof cached.pending === 'object' && cached.pending !== null ? cached : fresh();
      } catch { state = fresh(); }
      migrationSource = null;
      migrationDone = true;
      if (editor) {
        try {
          if (!storage.getItem(`bk-w-app:shared-imported:v2:${uid}`)) {
            const old = JSON.parse(storage.getItem(`bk-w-app:cleaning:v1:${uid}`) || 'null');
            migrationSource = recordsToImport(state, old);
            migrationDone = migrationSource.size === 0;
            if (!migrationDone) {
              for (const [path, record] of migrationSource) {
                const parts = path.split('/');
                if (parts[0] === 'days') {
                  state.completions[parts[1]] ??= {};
                  state.completions[parts[1]][parts[3]] ??= record;
                } else {
                  state[parts[0]] ??= {};
                  state[parts[0]][parts[1]] ??= record;
                }
              }
            }
          }
        } catch { /* Keep current data available if the old cache cannot be read. */ }
      }
      // Existing checklists from earlier versions have no problems collection yet.
      if (!state.problems || typeof state.problems !== 'object' || Array.isArray(state.problems)) state.problems = {};
      if (!state.goals || typeof state.goals !== 'object' || Array.isArray(state.goals)) state.goals = {};
      if (!state.topics || typeof state.topics !== 'object' || Array.isArray(state.topics)) state.topics = {};
      persist();
      emit();
      subscribe();
    },
    setDate(value) { date = value; subscribe(); emit(); },
    complete(taskId, completed, completedBy) {
      const record = { completed, completedAt: Date.now(), completedBy: (completedBy || 'Device checklist').slice(0, 100) };
      state.completions[date] ??= {};
      state.completions[date][taskId] = record;
      queue(`days/${date}/completions/${taskId}`, record);
    },
    addTask(task) {
      if (!validateTask(task)) throw new Error('Please check the task details.');
      state.tasks[task.id] = task;
      queue(`tasks/${task.id}`, task);
    },
    updateTask(id, changes) {
      const task = visibleTasks(state.tasks).find((item) => item.id === id);
      if (!task) throw new Error('This task is no longer available.');
      const record = { ...task, ...changes, id, startsOn: task.startsOn || '2020-01-01', custom: true };
      if (!validateTask(record)) throw new Error('Please check the task details.');
      state.tasks[id] = record;
      queue(`tasks/${id}`, record);
    },
    async removeTask(id, code) {
      const ownGeneration = generation;
      if (!await verifyDeletionCode(code)) throw new Error('Incorrect security code. Try again.');
      if (generation !== ownGeneration) throw new Error('Deletion cancelled because the account changed.');
      if (!visibleTasks(state.tasks).some((task) => task.id === id)) throw new Error('This task is no longer available.');
      // Keep a tombstone so starter tasks stay deleted across reloads and devices.
      const record = { id, deleted: true };
      state.tasks[id] = record;
      queue(`tasks/${id}`, record);
    },
    addProblem(problem) {
      if (!validateProblem(problem)) throw new Error('Please check the problem details.');
      state.problems[problem.id] = problem;
      queue(`problems/${problem.id}`, problem);
    },
    updateProblem(id, changes) {
      const problem = state.problems[id];
      if (!problem || problem.deleted) throw new Error('This problem is no longer available.');
      const record = { ...problem, ...changes, id };
      if (!validateProblem(record)) throw new Error('Please check the problem details.');
      state.problems[id] = record;
      queue(`problems/${id}`, record);
    },
    addGoal(goal) {
      if (!validateProblem(goal)) throw new Error('Please check the goal details.');
      state.goals[goal.id] = goal;
      queue(`goals/${goal.id}`, goal);
    },
    updateGoal(id, changes) {
      const goal = state.goals[id];
      if (!goal || goal.deleted) throw new Error('This goal is no longer available.');
      const record = { ...goal, ...changes, id };
      if (!validateProblem(record)) throw new Error('Please check the goal details.');
      state.goals[id] = record;
      queue(`goals/${id}`, record);
    },
    async removeGoal(id, code) {
      const ownGeneration = generation;
      if (!await verifyDeletionCode(code)) throw new Error('Incorrect security code. Try again.');
      if (generation !== ownGeneration) throw new Error('Deletion cancelled because the account changed.');
      if (!visibleProblems(state.goals).some((goal) => goal.id === id)) throw new Error('This goal is no longer available.');
      const record = { id, deleted: true };
      state.goals[id] = record;
      queue(`goals/${id}`, record);
    },
    addTopic(topic) {
      if (!validateTopic(topic)) throw new Error('Please check the topic details.');
      state.topics[topic.id] = topic;
      queue(`topics/${topic.id}`, topic);
    },
    updateTopic(id, changes) {
      const topic = state.topics[id];
      if (!topic || topic.deleted) throw new Error('This topic is no longer available.');
      const record = { ...topic, ...changes, id };
      if (!validateTopic(record)) throw new Error('Please check the topic details.');
      state.topics[id] = record;
      queue(`topics/${id}`, record);
    },
    async removeTopic(id, code) {
      const ownGeneration = generation;
      if (!await verifyDeletionCode(code)) throw new Error('Incorrect security code. Try again.');
      if (generation !== ownGeneration) throw new Error('Deletion cancelled because the account changed.');
      if (!visibleTopics(state.topics).some((topic) => topic.id === id)) throw new Error('This topic is no longer available.');
      const record = { id, deleted: true };
      state.topics[id] = record;
      queue(`topics/${id}`, record);
    },
    async removeProblem(id, code) {
      const ownGeneration = generation;
      if (!await verifyDeletionCode(code)) throw new Error('Incorrect security code. Try again.');
      if (generation !== ownGeneration) throw new Error('Deletion cancelled because the account changed.');
      if (!visibleProblems(state.problems).some((problem) => problem.id === id)) throw new Error('This problem is no longer available.');
      const record = { id, deleted: true };
      state.problems[id] = record;
      queue(`problems/${id}`, record);
    },
    saveSolution(id, solution, resolved, author) {
      const problem = state.problems[id];
      if (!problem || problem.deleted) throw new Error('This problem is no longer available.');
      if (resolved && !solution.trim()) throw new Error('Add a solution before marking this problem resolved.');
      const record = { ...problem, solution: solution.trim(), status: resolved ? 'resolved' : 'open', solutionBy: author.slice(0, 100), solutionAt: Date.now() };
      if (!validateProblem(record)) throw new Error('Please check the solution details.');
      state.problems[id] = record;
      queue(`problems/${id}`, record);
    },
    saveGoalSolution(id, solution, resolved, author) {
      const goal = state.goals[id];
      if (!goal || goal.deleted) throw new Error('This goal is no longer available.');
      if (resolved && !solution.trim()) throw new Error('Add a solution before marking this problem resolved.');
      const record = { ...goal, solution: solution.trim(), status: resolved ? 'resolved' : 'open', solutionBy: author.slice(0, 100), solutionAt: Date.now() };
      if (!validateProblem(record)) throw new Error('Please check the solution details.');
      state.goals[id] = record;
      queue(`goals/${id}`, record);
    },
    retry() { blocked = false; subscribe(); },
    destroy() { generation++; clearTimeout(syncTimeout); unsubscribers.forEach((unsubscribe) => unsubscribe()); },
  };
}
