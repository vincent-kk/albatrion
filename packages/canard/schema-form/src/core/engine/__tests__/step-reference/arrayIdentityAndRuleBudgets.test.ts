import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

const rowsSchema = {
  properties: {
    rows: {
      items: {
        properties: {
          cat: { controls: { injectTo: 'v => ({"../sub": v + "-default"})' } },
          sub: {},
          qty: {},
          total: { controls: { derived: '../qty * 10' } },
          note: { default: 'NEW' },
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
    properties: {
      arr: {
        items: { controls: { injectTo: 'v => ({["../" + (v + 1)]: v + 1})' } },
      },
    },
  };
  const result = play(schema, { arr: [] }, { path: '/arr', value: [0] });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/arr/50']);
  expect(result.readings.get('/arr')?.output).toEqual([0]);
});

it('51 already-created item rules have separate budgets', () => {
  const schema = {
    properties: {
      arr: {
        items: {
          properties: {
            v: { controls: { injectTo: 'v => ({"../echo": v})' } },
            echo: {},
          },
        },
      },
    },
  };
  const result = play(
    schema,
    { arr: Array.from({ length: 51 }, () => ({ v: -1 })) },
    { path: '/arr', value: Array.from({ length: 51 }, (_, v) => ({ v })) },
  );
  expect(result.error).toBeUndefined();
  expect(result.calls).toHaveLength(51);
  expect(result.readings.get('/arr/50/echo')?.output).toBe(50);
});

it('a 55-step cursor still spends one rule instance budget', () => {
  const schema = {
    properties: {
      idx: {
        default: 0,
        controls: {
          injectTo:
            'i => i < 55 ? ({["../r" + i]: true, "../idx": i + 1}) : ({})',
        },
      },
      ...Object.fromEntries(
        Array.from({ length: 55 }, (_, index) => ['r' + index, {}]),
      ),
    },
  };
  const loaded = play(schema, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.calls.map(({ value }) => value)).toEqual([0]);
  expect(loaded.readings.get('')?.output).toEqual({ idx: 0, r0: true });
  const result = step(schema, loaded.state, { path: '/idx', value: 1 });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/idx']);
  expect(result.calls).toHaveLength(50);
  expect(result.readings.get('')?.output).toEqual({ idx: 1, r0: true });
});

it('two rules that repeatedly change each other exhaust a rule budget', () => {
  const schema = {
    properties: {
      a: { controls: { injectTo: 'v => ({"../b": v + 1})' } },
      b: { controls: { injectTo: 'v => ({"../a": v + 1})' } },
    },
  };
  const result = play(schema, {}, { path: '', value: { a: 0, b: 0 } });
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/a', '/b']);
  expect(result.calls).toHaveLength(100);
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
