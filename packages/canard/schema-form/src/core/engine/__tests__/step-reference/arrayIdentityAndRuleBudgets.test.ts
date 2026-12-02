import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

const rowsSchema = {
  type: 'object',
  properties: {
    rows: {
      items: {
        properties: {
          cat: {
            type: JSON_VALUE_TYPES,
            controls: { injectTo: 'v => ({"../sub": v + "-default"})' },
          },
          sub: { type: JSON_VALUE_TYPES },
          qty: { type: JSON_VALUE_TYPES },
          total: {
            type: JSON_VALUE_TYPES,
            controls: { derived: '../qty * 10' },
          },
          note: { type: JSON_VALUE_TYPES, default: 'NEW' },
        },
      },
    },
  },
};

it('a whole-array replacement keeps index identities', () => {
  const loaded = editedRows();
  const result = step(rowsSchema, loaded.state, {
    path: '/rows',
    value: [{ cat: 'music', sub: 'jazz', qty: 1, total: 7 }],
  });
  expect(result.readings.get('/rows')?.output).toEqual([
    { cat: 'music', sub: 'music-default', qty: 1, total: 10 },
  ]);
  const prepend = step(rowsSchema, result.state, {
    path: '/rows',
    value: [
      { cat: 'toy', qty: 1 },
      { cat: 'music', sub: 'music-default', qty: 1, total: 10 },
    ],
  });
  expect(prepend.readings.get('/rows/0/note')?.output).toBeUndefined();
  expect(prepend.readings.get('/rows/1/note')?.output).toBe('NEW');
});

it('structural remove, push and insert preserve surviving item identities', () => {
  const loaded = editedRows();
  const id = loaded.readings.get('/rows/1/total')?.instance;
  const remove = step(rowsSchema, loaded.state, {
    kind: 'remove',
    path: '/rows',
    index: 0,
  });
  expect(remove.calls).toEqual([]);
  expect(remove.readings.get('/rows')?.output).toEqual([
    { cat: 'music', sub: 'jazz', qty: 1, total: 7 },
  ]);
  expect(remove.readings.get('/rows/0/total')?.instance).toBe(id);
  const push = step(rowsSchema, remove.state, {
    kind: 'push',
    path: '/rows',
    value: { cat: 'toy', qty: 1 },
  });
  expect(push.readings.get('/rows/1/note')?.output).toBe('NEW');
  const inserted = step(rowsSchema, push.state, {
    kind: 'insert',
    path: '/rows',
    index: 0,
    value: { cat: 'book', qty: 2 },
  });
  expect(inserted.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/rows/0/cat', 'book'],
  ]);
  expect(inserted.readings.get('/rows/1/total')).toMatchObject({
    instance: id,
    output: 7,
  });
  expect(inserted.readings.get('/rows/1/note')?.output).toBeUndefined();
  expect(inserted.readings.get('/rows/2/note')?.output).toBe('NEW');
});

it('generated same-declaration descendants exhaust lineage', () => {
  const schema = {
    type: 'object',
    properties: {
      arr: {
        items: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({["../" + (v + 1)]: v + 1})' },
        },
      },
    },
  };
  const result = play(schema, { arr: [] }, { path: '/arr', value: [0] });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/arr/64']);
  expect(result.readings.get('/arr')?.output).toEqual([0]);
});

it('65 already-created item rules have separate budgets', () => {
  const schema = {
    type: 'object',
    properties: {
      arr: {
        items: {
          properties: {
            v: {
              type: JSON_VALUE_TYPES,
              controls: { injectTo: 'v => ({"../echo": v})' },
            },
            echo: { type: JSON_VALUE_TYPES },
          },
        },
      },
    },
  };
  const result = play(
    schema,
    { arr: Array.from({ length: 65 }, () => ({ v: -1 })) },
    { path: '/arr', value: Array.from({ length: 65 }, (_, v) => ({ v })) },
  );
  expect(result.error).toBeUndefined();
  expect(result.calls).toHaveLength(65);
  expect(result.readings.get('/arr/64/echo')?.output).toBe(64);
});

it('a 69-step cursor still spends one rule instance budget', () => {
  const schema = {
    type: 'object',
    properties: {
      idx: {
        type: JSON_VALUE_TYPES,
        default: 0,
        controls: {
          injectTo:
            'i => i < 69 ? ({["../r" + i]: true, "../idx": i + 1}) : ({})',
        },
      },
      ...Object.fromEntries(
        Array.from({ length: 69 }, (_, index) => [
          'r' + index,
          { type: JSON_VALUE_TYPES },
        ]),
      ),
    },
  };
  const loaded = play(schema, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.calls.map(({ value }) => value)).toEqual([0]);
  expect(loaded.readings.get('')?.output).toEqual({ idx: 0, r0: true });
  const result = step(schema, loaded.state, { path: '/idx', value: 1 });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/idx']);
  expect(result.calls).toHaveLength(64);
  expect(result.readings.get('')?.output).toEqual({ idx: 1, r0: true });
});

it('two rules that repeatedly change each other exhaust a rule budget', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../b": v + 1})' },
      },
      b: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({"../a": v + 1})' },
      },
    },
  };
  const result = play(schema, {}, { path: '', value: { a: 0, b: 0 } });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/a', '/b']);
  expect(result.calls).toHaveLength(128);
  expect(result.readings.get('')?.output).toEqual({ a: 0, b: 0 });
});

/**
 * Load the two authored rows and apply the second row's three manual edits.
 * @returns Commit used by both whole-array and identity-preserving traces.
 */
function editedRows() {
  return play(
    rowsSchema,
    {
      rows: [
        { cat: 'book', qty: 2 },
        { cat: 'music', qty: 1 },
      ],
    },
    { path: '/rows/1/sub', value: 'jazz' },
    { path: '/rows/1/total', value: 7 },
    { path: '/rows/1/note', value: undefined },
  );
}
