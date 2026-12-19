const test = require('node:test');
const assert = require('node:assert/strict');
const { translateWithCache } = require('./index.js');

test('database cache reuses translations across requests and only translates misses', async () => {
  const records = new Map();
  const calls = [];
  const database = {
    collection: () => ({ doc: (id) => ({ id }) }),
    getAll: async (...refs) => refs.map((ref) => ({ data: () => records.get(ref.id) })),
    batch: () => {
      const writes = [];
      return {
        set: (ref, value) => writes.push([ref.id, value]),
        commit: async () => writes.forEach(([id, value]) => records.set(id, value)),
      };
    },
  };
  const provider = {
    translate: async (texts, options) => {
      calls.push({ texts, options });
      return [texts.map((text) => ({ 'Clean the door': 'Limpiar la puerta', 'Wipe the handle': 'Limpiar la manija' })[text])];
    },
  };

  assert.deepEqual(await translateWithCache(['Clean the door', 'Clean the door'], 'es', database, provider), ['Limpiar la puerta', 'Limpiar la puerta']);
  assert.deepEqual(await translateWithCache(['Clean the door', 'Wipe the handle'], 'es', database, provider), ['Limpiar la puerta', 'Limpiar la manija']);
  assert.deepEqual(await translateWithCache(['Clean the door'], 'es', database, provider), ['Limpiar la puerta']);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map((call) => call.texts), [['Clean the door'], ['Wipe the handle']]);
  assert.equal(records.size, 2);
  assert.ok([...records.values()].every((record) => !Object.hasOwn(record, 'sourceText')));
});
