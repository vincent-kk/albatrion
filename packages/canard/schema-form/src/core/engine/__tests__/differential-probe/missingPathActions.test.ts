import { expect, it } from 'vitest';

import { applyAction } from './engine/applyAction';
import { createEngine } from './engine/createEngine';
import { runBoundary } from './engine/runBoundary';
import type { Action } from './types';

/** Closed branch fixture with retained scalar and array addresses. */
const schema = {
  type: 'object',
  properties: {
    open: { type: 'boolean' },
    p: {
      type: 'object',
      controls: { active: '../open' },
      properties: {
        x: { type: 'number' },
        list: { type: 'array', items: { type: 'number' } },
      },
    },
  },
};

/** Caller actions that require an actual live target at their path. */
const actions: [string, Action][] = [
  ['write', { path: '/p/x', value: 5 }],
  ['merge', { path: '/p', merge: true, value: { x: 6 } }],
  ['list edit', { kind: 'push', path: '/p/list', value: 4 }],
];

it.each(actions)('refuses a %s whose target is not live', (_, action) => {
  const data = { open: true, p: { x: 1, list: [1] } };
  const { root, ...observers } = createEngine({
    name: 'closed branch',
    data,
    schema,
  });
  const engine = { root, ...observers };
  expect(
    runBoundary(engine, { kind: 'load', value: data }, true, undefined).exit,
  ).toStrictEqual({ threw: false });
  applyAction(root, { path: '/open', value: false });
  if (!('path' in action)) throw Error('Missing addressed action');
  expect(root.find(action.path)).toBeNull();
  expect(() => applyAction(root, action)).toThrow(
    'No live field at ' + action.path,
  );
  expect(() =>
    applyAction(root, { kind: 'reset', path: action.path }),
  ).not.toThrow();
  applyAction(root, { path: '/open', value: true });
  expect(root.find('/p/x')?.value).toBe(1);
  expect(root.find('/p/list')?.value).toStrictEqual([1]);
});
