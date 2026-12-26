import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('resolves a held write by live identity and warns after retirement', () => {
  const schema = { type: 'array', items: { type: 'string' } };
  const before = play(schema, ['a', 'b']);
  const instance = before.readings.get('/1')?.instance;
  if (instance === undefined) throw new Error('expected held item');
  const moved = step(schema, before.state, {
    kind: 'batch',
    writes: [
      { kind: 'remove', path: '', index: 0 },
      { kind: 'setHeld', instance, value: 'edited' },
    ],
  });
  expect(moved.readings.get('')?.output).toEqual(['edited']);
  const removed = step(schema, moved.state, {
    kind: 'remove',
    path: '',
    index: 0,
  });
  const detached = step(schema, removed.state, {
    kind: 'setHeld',
    instance,
    value: 'ignored',
  });
  expect(detached.state).toEqual(removed.state);
  expect(detached.warnings).toEqual(['detached-write']);
});

it('runs an updater on the current field value in a batch', () => {
  const schema = { type: 'array', items: { type: 'string' } };
  const before = play(schema, ['a']);
  const after = step(schema, before.state, {
    kind: 'batch',
    writes: [
      { kind: 'push', path: '', value: 'b' },
      {
        kind: 'update',
        path: '',
        update: (value) => {
          expect(value).toEqual(['a', 'b']);
          return ['a', 'b', 'c'];
        },
      },
    ],
  });
  expect(after.readings.get('')?.output).toEqual(['a', 'b', 'c']);
});

it('reads declared non-enumerable own keys without adding non-enumerable extras', () => {
  const schema = {
    type: 'object',
    properties: {
      known: { properties: { child: { type: JSON_VALUE_TYPES } } },
    },
  };
  const before = play(schema, { known: { child: 'old' }, extra: 1 });
  const hidden = Object.defineProperties(
    {},
    {
      known: { value: Object.defineProperty({}, 'child', { value: 'new' }) },
      extra: { value: 2 },
    },
  );
  const changed = step(schema, before.state, {
    path: '',
    value: hidden,
    merge: true,
  });
  expect(changed.readings.get('')?.output).toEqual({
    known: { child: 'new' },
    extra: 1,
  });
});

it('protects a declared hidden load input and restores it on reset', () => {
  const schema = {
    type: 'object',
    properties: {
      source: { type: JSON_VALUE_TYPES },
      target: { type: JSON_VALUE_TYPES, controls: { derived: '../source' } },
    },
  };
  const input = Object.defineProperty({ source: 1 }, 'target', { value: 9 });
  const loaded = play(schema, input);
  expect(loaded.readings.get('/target')?.output).toBe(9);
  const edited = step(schema, loaded.state, { path: '/target', value: 2 });
  const reset = step(schema, edited.state, { kind: 'reset', path: '/target' });
  expect(reset.readings.get('/target')?.output).toBe(9);
});
