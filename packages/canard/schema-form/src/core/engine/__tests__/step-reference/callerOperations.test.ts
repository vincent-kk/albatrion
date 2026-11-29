import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('resolves a held write by live identity and warns after retirement', () => {
  const schema = { items: { type: 'string' } };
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
  const schema = { items: { type: 'string' } };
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
  const schema = { properties: { known: { properties: { child: {} } } } };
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
    properties: {
      source: {},
      target: { controls: { derived: '../source' } },
    },
  };
  const input = Object.defineProperty({ source: 1 }, 'target', { value: 9 });
  const loaded = play(schema, input);
  expect(loaded.readings.get('/target')?.output).toBe(9);
  const edited = step(schema, loaded.state, { path: '/target', value: 2 });
  const reset = step(schema, edited.state, { kind: 'reset', path: '/target' });
  expect(reset.readings.get('/target')?.output).toBe(9);
});

it('does not let an instance from a previous load address a fresh lifetime', () => {
  const schema = { properties: { value: {} } };
  const old = play(schema, { value: 1 });
  const instance = old.readings.get('/value')?.instance;
  if (instance === undefined) throw new Error('expected held instance');
  const fresh = step(schema, old.state, { kind: 'load', value: { value: 2 } });
  const held = step(schema, fresh.state, {
    kind: 'setHeld',
    instance,
    value: 3,
  });
  expect(held.readings.get('/value')?.output).toBe(2);
  expect(held.warnings).toEqual(['detached-write']);
});
