import { expect, it } from 'vitest';

import { observeEdge } from './observeEdge';
import { play } from './play';
import { step } from './step';

it('clears interaction on a false-to-true commit without touching the value', () => {
  const schema = {
    properties: {
      clear: {},
      target: { controls: { resetInteraction: '../clear === true' } },
      other: {},
    },
  };
  const before = play(schema, { clear: false, target: 'held' });
  const first = step(schema, before.state, {
    path: '/clear',
    value: true,
    automatic: 'off',
  });
  expect(observeEdge(before.state, first).interactionResets).toEqual([
    '/target',
  ]);
  expect(first.readings.get('/target')?.output).toBe('held');
  const later = step(schema, first.state, { path: '/other', value: 9 });
  expect(observeEdge(first.state, later).interactionResets).toEqual([]);
  const scoped = step(schema, later.state, { kind: 'reset', path: '/target' });
  expect(observeEdge(later.state, scoped).interactionResets).toEqual([
    '/target',
  ]);
});

it('tests only commits and retains a batch member’s interaction reset at the edge', () => {
  const schema = {
    properties: {
      clear: {},
      replace: {
        controls: {
          injectTo: 'v => ({ "../clear": v === true ? false : undefined })',
        },
      },
      target: { controls: { resetInteraction: '../clear === true' } },
    },
  };
  const before = play(schema, { clear: false, target: 'held' });
  const one = step(schema, before.state, {
    path: '',
    value: { clear: true, replace: true },
    merge: true,
  });
  expect(observeEdge(before.state, one).interactionResets).toEqual([]);
  const batch = step(schema, before.state, {
    kind: 'batch',
    writes: [
      { path: '/clear', value: true },
      { path: '/clear', value: false },
    ],
  });
  expect(observeEdge(before.state, batch)).toMatchObject({
    onChangeCount: 0,
    values: [],
    interactionResets: ['/target'],
  });
});

it('clears on a true rule at load and entry, and consumes a new attachment on a live target', () => {
  const schema = {
    properties: {
      open: {},
      target: {
        controls: { active: '../open === true', resetInteraction: true },
      },
      stable: {},
    },
    allOf: [
      {
        controls: { active: './open === true' },
        properties: { stable: { controls: { resetInteraction: true } } },
      },
    ],
  };
  const closed = play(schema, { open: false });
  const entered = step(schema, closed.state, { path: '/open', value: true });
  expect(observeEdge(closed.state, entered).interactionResets).toEqual([
    '/target',
  ]);
  const loaded = play(schema, { open: true });
  expect(observeEdge(undefined, loaded).interactionResets).toEqual([
    '/target',
    '/stable',
  ]);
});
