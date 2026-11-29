import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { InactiveResolver } from './types';

/** List whose admission can change while its stored positions survive. */
const gatedList = {
  properties: {
    flag: { type: 'boolean' },
    list: {
      type: 'array',
      controls: { active: '../flag === true' },
      items: { type: 'string', default: 'D' },
    },
  },
};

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

it('preserves an existing empty array position without a birth default on re-entry', () => {
  const loaded = play(gatedList, { flag: true, list: ['x', 'y'] });
  const cleared = step(gatedList, loaded.state, {
    path: '/list/1',
    value: undefined,
  });
  const hidden = step(gatedList, cleared.state, {
    path: '/flag',
    value: false,
  });
  const reopened = step(gatedList, hidden.state, {
    path: '/flag',
    value: true,
  });
  const position = cleared.state.sources.children
    .get('list')
    ?.children.get('1');
  expect(position).toBeDefined();
  expect(
    reopened.state.sources.children.get('list')?.children.get('1')?.id,
  ).toBe(position?.id);
  expect(reopened.readings.get('/list/1')?.instance).not.toBe(
    position?.instance,
  );
  expect(reopened.readings.get('/list/1')).toMatchObject({
    isLive: true,
    keptSource: null,
    value: undefined,
    output: null,
  });
  expect(reopened.readings.get('/list')?.output).toEqual(['x', null]);
});

it('reads null as an empty local value at a retained non-nullable array position', () => {
  const written = play(
    gatedList,
    { flag: true, list: ['x', 'y'] },
    { path: '/list/1', value: null },
    { path: '/flag', value: false },
    { path: '/flag', value: true },
  );
  const loaded = play(
    gatedList,
    { flag: false, list: ['x', null] },
    { path: '/flag', value: true },
  );

  const cleared = play(
    gatedList,
    { flag: true, list: ['x', 'y'] },
    { path: '/list/1', value: undefined },
  );

  for (const result of [written, loaded, cleared]) {
    expect(result.readings.get('/list/1')).toMatchObject({
      isLive: true,
      types: ['string'],
      keptSource: null,
      value: undefined,
      output: null,
    });
    expect(result.readings.get('/list')?.output).toEqual(['x', null]);
  }
});

it('applies the last live fragment or branch policy on departure', () => {
  const shown = { type: 'boolean' };
  const secret = { type: 'string' };
  for (const schema of [
    {
      properties: { shown },
      allOf: [
        {
          controls: { active: './shown', unsetOnInactive: true },
          properties: { secret },
        },
      ],
    },
    {
      properties: { shown },
      if: { properties: { shown: { const: true } } },
      then: {
        properties: {
          secret: { ...secret, controls: { unsetOnInactive: true } },
        },
      },
    },
  ]) {
    const loaded = play(schema, { shown: true, secret: 'held' });
    expect(loaded.readings.get('/secret')?.output).toBe('held');
    const exited = step(schema, loaded.state, { path: '/shown', value: false });
    expect(exited.readings.get('/secret')).toMatchObject({
      isLive: false,
      keptSource: undefined,
    });
    const returned = step(schema, exited.state, {
      path: '/shown',
      value: true,
    });
    expect(returned.readings.get('')?.output).toEqual({ shown: true });
  }
});
