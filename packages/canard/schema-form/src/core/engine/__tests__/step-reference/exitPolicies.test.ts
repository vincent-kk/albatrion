import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { InactiveResolver } from './types';

it('uses the last supplied resolver result from the departing instance', () => {
  const scope: InactiveResolver = (value, { dataPath, rootValue }) => ({
    value,
    dataPath,
    rootValue,
  });
  const schema = {
    properties: {
      on: {},
      old: { controls: { active: '../on === true', inactiveValue: scope } },
    },
  };
  const before = play(schema, { on: true, old: 'kept' });
  const instance = before.readings.get('/old')?.instance;
  if (instance === undefined) throw new Error('expected a mounted field');
  const exit = { path: '/on', value: false };
  expect(
    step(schema, before.state, exit).readings.get('/old')?.keptSource,
  ).toEqual({
    value: 'kept',
    dataPath: '/old',
    rootValue: { on: true, old: 'kept' },
  });
  const listener = step(schema, before.state, exit, {
    inactiveResolvers: new Map([
      [instance, [() => 'listener', () => undefined]],
    ]),
  });
  expect(listener.readings.get('/old')?.keptSource).toBe('listener');
  const loaded = play(schema, { on: false, old: 'initial' });
  expect(loaded.readings.get('/old')?.keptSource).toBe('initial');
});

it('stores an empty non-nullable leaf position and preserves it on a fresh load', () => {
  const schema = { items: { type: 'string', default: 'default' } };
  const before = play(schema, ['kept'], {
    kind: 'push',
    path: '',
    value: undefined,
  });
  expect(before.readings.get('')?.output).toEqual(['kept', 'default']);
  const cleared = step(schema, before.state, { path: '/0', value: undefined });
  expect(cleared.readings.get('/0')).toMatchObject({
    keptSource: null,
    value: undefined,
    output: null,
  });
  const reload = play(schema, cleared.readings.get('')?.output);
  expect(reload.readings.get('')?.output).toEqual([null, 'default']);
  expect(reload.readings.get('/0')).toMatchObject({
    keptSource: null,
    value: undefined,
    output: null,
  });
});
