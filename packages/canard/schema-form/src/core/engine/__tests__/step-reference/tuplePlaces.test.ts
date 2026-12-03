import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { tupleWithTemplatedTail } from './fixtures/tupleWithTemplatedTail';
import { play } from './play';
import { step } from './step';

it('keeps fixed places outside the installed extent on whole writes', () => {
  const schema = {
    type: 'object',
    properties: {
      focus: {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
      },
    },
  };
  const before = play(schema, { focus: 'bad' });
  const first = before.readings.get('/focus/0');
  const second = before.readings.get('/focus/1');
  if (!first?.isLive || !second?.isLive)
    throw new Error('expected both fixed places to be live');

  const rejected = step(schema, before.state, {
    path: '/focus',
    value: { '0': 'left' },
  });
  expect(rejected.readings.get('/focus')).toMatchObject({
    keptSource: { '0': 'left' },
    isMisfit: true,
    value: [],
  });
  expect(rejected.readings.get('/focus/0')?.instance).toBe(first.instance);
  expect(rejected.readings.get('/focus/1')?.instance).toBe(second.instance);

  const short = step(schema, rejected.state, { path: '/focus', value: ['a'] });
  const replaced = step(schema, short.state, { path: '/focus', value: ['b'] });
  expect(short.readings.get('/focus/1')?.instance).toBe(second.instance);
  expect(replaced.readings.get('/focus/1')?.instance).toBe(second.instance);

  const empty = step(schema, before.state, { path: '/focus', value: [] });
  expect(empty.readings.get('/focus/0')?.instance).toBe(first.instance);
  expect(empty.readings.get('/focus/1')?.instance).toBe(second.instance);
});

it('gives an absent tuple presence through its fixed defaults like an object', () => {
  const schema = {
    type: 'object',
    properties: {
      tup: {
        prefixItems: [
          { type: 'string', default: 'a' },
          { type: 'number', default: 1 },
        ],
      },
      object: { properties: { value: { type: JSON_VALUE_TYPES, default: 2 } } },
      empty: { prefixItems: [{ type: 'number' }] },
    },
  };
  const loaded = play(schema, {});
  expect(loaded.readings.get('')?.output).toEqual({
    tup: ['a', 1],
    object: { value: 2 },
  });
  expect(loaded.readings.get('/empty/0')).toMatchObject({
    isLive: true,
    output: undefined,
  });
  expect(play(schema, { tup: ['z'] }).readings.get('/tup')?.output).toEqual([
    'z',
    1,
  ]);
  expect(play(schema, { tup: [] }).readings.get('/tup')?.output).toEqual([
    'a',
    1,
  ]);
});

it('fills an empty fixed position without replacing a supplied fixed position', () => {
  const schema = {
    type: 'object',
    properties: {
      t: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => ({ "/tup/0": "replaced", "/tup/1": 8 })' },
      },
      tup: {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
      },
    },
  };
  const result = play(schema, { t: true, tup: ['z'] });
  expect(result.readings.get('/tup')?.output).toEqual(['z', 8]);
  expect(result.readings.get('/tup/0')?.keptSource).toBe('z');
  expect(result.readings.get('/tup/1')?.types).toEqual(['number']);
});

it('keeps absent prefix places addressable and emits null for a hole before a value', () => {
  const schema = {
    type: 'object',
    properties: {
      tup: {
        prefixItems: [
          { type: 'string' },
          { type: JSON_VALUE_TYPES, default: 1 },
        ],
      },
    },
  };
  const result = play(schema, {});
  expect(result.readings.get('/tup')?.output).toEqual([null, 1]);
  expect(result.readings.get('/tup/0')).toMatchObject({
    isLive: true,
    keptSource: null,
    output: null,
  });
});

it('preserves fixed identities and allows edits in the declared homogeneous tail', () => {
  const schema = {
    type: 'object',
    properties: {
      tup: {
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'number', default: 2 },
      },
    },
  };
  const loaded = play(schema, { tup: ['z', 1, 7] });
  const pushed = step(schema, loaded.state, {
    kind: 'push',
    path: '/tup',
    value: undefined,
  });
  expect(pushed.readings.get('/tup')?.output).toEqual(['z', 1, 7, 2]);
  for (const path of ['/tup/0', '/tup/1'])
    expect(pushed.readings.get(path)?.instance).toBe(
      loaded.readings.get(path)?.instance,
    );
  const removedPrefix = step(schema, loaded.state, {
    kind: 'remove',
    path: '/tup',
    index: 0,
  });
  const insertedPrefix = step(schema, loaded.state, {
    kind: 'insert',
    path: '/tup',
    index: 1,
    value: 8,
  });
  expect(removedPrefix.readings.get('/tup')?.output).toEqual(['1', 7]);
  expect(insertedPrefix.readings.get('/tup')?.output).toEqual(['z', 8, 1, 7]);
  expect(removedPrefix.readings.get('/tup/0')?.instance).not.toBe(
    loaded.readings.get('/tup/0')?.instance,
  );
  expect(insertedPrefix.readings.get('/tup/0')?.instance).toBe(
    loaded.readings.get('/tup/0')?.instance,
  );
  const tail = step(schema, pushed.state, {
    kind: 'remove',
    path: '/tup',
    index: 2,
  });
  expect(tail.readings.get('/tup')?.output).toEqual(['z', 1, 2]);
  expect(tail.readings.get('/tup/2')?.instance).toBe(
    pushed.readings.get('/tup/3')?.instance,
  );
});

it('rebinds a gate input that moves into a fixed position during removal', () => {
  const { schema, initial } = tupleWithTemplatedTail;
  const loaded = play(schema, initial);
  const removed = step(schema, loaded.state, {
    kind: 'remove',
    path: '/rows',
    index: 0,
  });
  expect(removed.readings.get('')?.output).toEqual({
    rows: [{ on: false }, { on: true }],
  });
  expect(removed.readings.get('/rows/0')?.instance).not.toBe(
    loaded.readings.get('/rows/1')?.instance,
  );
  expect(removed.readings.get('/rows/1')?.instance).toBe(
    loaded.readings.get('/rows/2')?.instance,
  );
  expect(removed.calls).toEqual([]);
});

it('resets fixed positions by their address in the last load', () => {
  const schema = {
    type: 'object',
    properties: {
      tup: {
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'number' },
      },
    },
  };
  const changed = play(
    schema,
    { tup: ['z', 1, 7] },
    { path: '/tup/1', value: 9 },
    { path: '/tup/2', value: 8 },
  );
  const reset = step(schema, changed.state, { kind: 'reset', path: '/tup/1' });
  expect(reset.readings.get('/tup')?.output).toEqual(['z', 1, 8]);
  const tail = step(schema, reset.state, { kind: 'reset', path: '/tup/2' });
  expect(tail.readings.get('/tup')?.output).toEqual(['z', 1, 7]);
});

it('keeps raw extras beyond a tuple prefix without instantiating them', () => {
  const schema = {
    type: 'object',
    properties: { tup: { prefixItems: [{ type: 'number' }], items: false } },
  };
  const loaded = play(schema, { tup: [1, { retained: 2 }, undefined, null] });
  expect(loaded.readings.get('/tup')?.keptSource).toEqual([
    1,
    { retained: 2 },
    undefined,
    null,
  ]);
  expect(loaded.readings.get('/tup')?.output).toEqual([
    1,
    { retained: 2 },
    undefined,
    null,
  ]);
  expect(loaded.readings.has('/tup/1')).toBe(false);
  const modified = step(schema, loaded.state, {
    path: '/tup/2',
    value: ['opaque'],
  });
  expect(modified.readings.get('/tup')?.output).toEqual([
    1,
    { retained: 2 },
    ['opaque'],
    null,
  ]);
  expect(modified.readings.has('/tup/2')).toBe(false);
});

it('rebinds a promoted extra to a fresh lifetime at its fixed position', () => {
  const schema = {
    type: 'array',
    prefixItems: [{ type: 'string' }, { type: 'number' }],
    items: false,
  };
  const loaded = play(schema, ['a', '2', '3', 'tail']);
  const previous = loaded.readings.get('/1');
  if (!previous) throw new Error('expected the original fixed position');
  const removed = step(schema, loaded.state, {
    kind: 'remove',
    path: '',
    index: 0,
  });
  expect(removed.readings.get('')?.output).toEqual(['2', 3, 'tail']);
  expect(removed.readings.get('/1')).toMatchObject({
    isLive: true,
    value: 3,
    keptSource: '3',
  });
  expect(removed.readings.get('/1')?.instance).not.toBe(previous.instance);
  expect(removed.state.sources.children.get('1')?.id).toBe(
    loaded.state.sources.children.get('1')?.id,
  );
  expect(removed.readings.has('/2')).toBe(false);
  const rejected = step(schema, removed.state, {
    kind: 'setHeld',
    instance: previous.instance,
    value: 99,
  });
  expect(rejected.warnings).toEqual(['detached-write']);
  const edited = step(schema, removed.state, { path: '/1', value: 8 });
  const reset = step(schema, edited.state, { kind: 'reset', path: '/1' });
  expect(reset.readings.get('/1')).toMatchObject({ keptSource: '3', value: 3 });
});

it('inserts into a raw tail in array order without allocating a field', () => {
  const schema = { type: 'array', prefixItems: [{ type: 'number' }] };
  const before = play(schema, [1, 'second', 'last']);
  const inserted = step(schema, before.state, {
    kind: 'insert',
    path: '',
    index: 1,
    value: 'inserted',
  });
  expect(inserted.readings.get('')?.output).toEqual([
    1,
    'inserted',
    'second',
    'last',
  ]);
  expect(inserted.readings.get('/0')?.instance).toBe(
    before.readings.get('/0')?.instance,
  );
  expect([...inserted.readings.keys()]).toEqual(['', '/0']);
  const removed = step(schema, inserted.state, {
    kind: 'remove',
    path: '',
    index: 2,
  });
  expect(removed.readings.get('')?.output).toEqual([1, 'inserted', 'last']);
});

/** A form with one fixed place that can stay empty throughout a list edit. */
const threePlaceTuple = {
  type: 'object',
  properties: {
    focus: {
      type: 'array',
      prefixItems: [
        { type: 'string' },
        { type: 'number' },
        { type: 'boolean' },
      ],
    },
  },
};

it('installs a supplied value into the existing empty fixed place on a whole write', () => {
  const loaded = play(threePlaceTuple, { focus: ['a'] });
  const empty = loaded.readings.get('/focus/1');
  if (!empty?.isLive) throw new Error('expected a live empty fixed place');

  const written = step(threePlaceTuple, loaded.state, {
    path: '/focus',
    value: ['x', 5],
  });

  expect(written.readings.get('/focus/1')).toMatchObject({
    isLive: true,
    instance: empty.instance,
    keptSource: 5,
    value: 5,
  });
});

it('keeps a third empty place through pop, push, and clear', () => {
  const loaded = play(threePlaceTuple, { focus: ['a', 1] });
  const second = loaded.readings.get('/focus/1');
  const third = loaded.readings.get('/focus/2');
  if (!second?.isLive || !third?.isLive)
    throw new Error('expected live fixed places');

  const popped = step(threePlaceTuple, loaded.state, {
    kind: 'pop',
    path: '/focus',
  });
  const emptied = popped.readings.get('/focus/1');
  if (!emptied?.isLive)
    throw new Error('expected the emptied place to be live');
  expect(emptied.instance).not.toBe(second.instance);
  expect(popped.readings.get('/focus/2')?.instance).toBe(third.instance);

  const pushed = step(threePlaceTuple, popped.state, {
    kind: 'push',
    path: '/focus',
    value: 'p',
  });
  expect(pushed.readings.get('/focus/1')).toMatchObject({
    isLive: true,
    keptSource: 'p',
  });
  expect(pushed.readings.get('/focus/1')?.instance).not.toBe(emptied.instance);
  expect(pushed.readings.get('/focus/2')?.instance).toBe(third.instance);

  const cleared = step(threePlaceTuple, pushed.state, {
    kind: 'clear',
    path: '/focus',
  });
  expect(cleared.readings.get('/focus/2')?.instance).toBe(third.instance);
});

it('renews only the first fixed place when pushing onto a rejected source', () => {
  const loaded = play(threePlaceTuple, { focus: 'bad' });
  const first = loaded.readings.get('/focus/0');
  const second = loaded.readings.get('/focus/1');
  const third = loaded.readings.get('/focus/2');
  if (!first?.isLive || !second?.isLive || !third?.isLive)
    throw new Error('expected all fixed places to be live');

  const pushed = step(threePlaceTuple, loaded.state, {
    kind: 'push',
    path: '/focus',
    value: 'p',
  });

  expect(pushed.readings.get('/focus/0')).toMatchObject({
    isLive: true,
    keptSource: 'p',
  });
  expect(pushed.readings.get('/focus/0')?.instance).not.toBe(first.instance);
  expect(pushed.readings.get('/focus/1')?.instance).toBe(second.instance);
  expect(pushed.readings.get('/focus/2')?.instance).toBe(third.instance);
});

it('keeps a third empty place through removal and insertion that shift members', () => {
  const loaded = play(threePlaceTuple, { focus: ['a', 1] });
  const third = loaded.readings.get('/focus/2');
  if (!third?.isLive) throw new Error('expected the third place to be live');

  const removed = step(threePlaceTuple, loaded.state, {
    kind: 'remove',
    path: '/focus',
    index: 0,
  });
  const emptied = removed.readings.get('/focus/1');
  if (!emptied?.isLive)
    throw new Error('expected the emptied place to be live');
  expect(removed.readings.get('/focus/2')?.instance).toBe(third.instance);

  const inserted = step(threePlaceTuple, removed.state, {
    kind: 'insert',
    path: '/focus',
    index: 0,
    value: 'i',
  });
  expect(inserted.readings.get('/focus/1')).toMatchObject({
    isLive: true,
    keptSource: 1,
  });
  expect(inserted.readings.get('/focus/1')?.instance).not.toBe(
    emptied.instance,
  );
  expect(inserted.readings.get('/focus/2')?.instance).toBe(third.instance);
});

it('renews an empty fixed place when its discriminated tuple returns', () => {
  const schema = {
    type: 'object',
    properties: {
      focus: {
        type: 'object',
        controls: { discriminator: 'kind' },
        properties: { kind: { type: 'string' } },
        oneOf: [
          {
            properties: {
              kind: { const: 'a' },
              t: { type: 'array', prefixItems: [{ type: 'string' }] },
            },
          },
          {
            properties: {
              kind: { const: 'b' },
              t: {
                type: 'array',
                prefixItems: [
                  { type: 'string' },
                  { type: 'number' },
                  { type: 'object', properties: { z: { type: 'string' } } },
                ],
              },
            },
          },
        ],
      },
    },
  };
  const loaded = play(schema, { focus: { kind: 'b', t: ['x'] } });
  const empty = loaded.readings.get('/focus/t/2');
  if (!empty?.isLive) throw new Error('expected a live empty fixed place');

  const narrowed = step(schema, loaded.state, {
    path: '/focus/kind',
    value: 'a',
  });
  const reopened = step(schema, narrowed.state, {
    path: '/focus/kind',
    value: 'b',
  });
  const returned = reopened.readings.get('/focus/t/2');

  expect(narrowed.readings.get('/focus/t/2')?.isLive).not.toBe(true);
  expect(returned).toMatchObject({ isLive: true });
  expect(returned?.instance).not.toBe(empty.instance);
});

it('renews an empty fixed place after its parent departs and returns', () => {
  const schema = {
    type: 'object',
    properties: {
      show: { type: 'boolean' },
      focus: {
        type: 'object',
        controls: { active: '../show' },
        properties: {
          t: {
            type: 'array',
            prefixItems: [{ type: 'string' }, { type: 'number' }],
          },
        },
      },
    },
  };
  const loaded = play(schema, { show: true, focus: { t: ['x'] } });
  const empty = loaded.readings.get('/focus/t/1');
  if (!empty?.isLive) throw new Error('expected a live empty fixed place');

  const hidden = step(schema, loaded.state, { path: '/show', value: false });
  const reopened = step(schema, hidden.state, { path: '/show', value: true });
  const returned = reopened.readings.get('/focus/t/1');

  expect(hidden.readings.get('/focus/t/1')?.isLive).not.toBe(true);
  expect(returned).toMatchObject({ isLive: true });
  expect(returned?.instance).not.toBe(empty.instance);
});
