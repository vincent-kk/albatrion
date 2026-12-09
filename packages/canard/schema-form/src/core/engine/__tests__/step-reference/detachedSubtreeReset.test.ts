import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

/** An edited subtree with a snapshot value it would restore if reset while live. */
const schema = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    target: {
      controls: { active: '../on === true' },
      properties: { child: { type: 'string' } },
    },
  },
};

it('silently ignores subtree reset paths without a live field', () => {
  const closed = play(
    schema,
    { on: true, target: { child: 'loaded' } },
    { path: '/target/child', value: 'edited' },
    { path: '/on', value: false },
  );

  for (const path of ['/target', '/missing']) {
    const result = step(schema, closed.state, { kind: 'reset', path });
    expect(result).toEqual({ ...closed, calls: [] });
  }
});

it('warns without resetting a retired held subtree outside or inside the batch that closes it', () => {
  const edited = play(
    schema,
    { on: true, target: { child: 'loaded' } },
    { path: '/target/child', value: 'edited' },
  );
  const instance = edited.readings.get('/target')?.instance;
  if (instance === undefined) throw new Error('Expected a live subtree');
  const close = { path: '/on', value: false };
  const closed = step(schema, edited.state, close);
  const reset = { kind: 'resetHeld', instance } as const;
  const outside = step(schema, closed.state, reset);
  const inside = step(schema, edited.state, {
    kind: 'batch',
    writes: [close, reset, { kind: 'reset', path: '/target' }],
  });
  const expected = { ...closed, warnings: ['detached-write'], calls: [] };
  expect(outside).toEqual(expected);
  expect(inside).toEqual(expected);
  expect(inside.readings.get('/target/child')?.keptSource).toBe('edited');

  const reopened = step(schema, inside.state, { path: '/on', value: true });
  expect(reopened.readings.get('/target')?.instance).not.toBe(instance);
  expect(step(schema, reopened.state, reset)).toEqual({
    ...reopened,
    warnings: ['detached-write'],
    calls: [],
  });
  const byPath = step(schema, reopened.state, {
    kind: 'reset',
    path: '/target',
  });
  expect(byPath.readings.get('/target/child')?.output).toBe('loaded');
});

it('resets a live held item at its moved path using its original load data', () => {
  const list = { type: 'array', items: { type: 'string' } };
  const edited = play(list, ['first', 'second'], {
    path: '/1',
    value: 'edited',
  });
  const instance = edited.readings.get('/1')?.instance;
  if (instance === undefined) throw new Error('Expected a live item');
  const moved = step(list, edited.state, {
    kind: 'remove',
    path: '',
    index: 0,
  });
  expect(moved.readings.get('/0')).toMatchObject({
    instance,
    output: 'edited',
  });

  const result = step(list, moved.state, { kind: 'resetHeld', instance });
  expect(result.readings.get('')?.output).toEqual(['second']);
  expect(result.warnings).toBeUndefined();
});
