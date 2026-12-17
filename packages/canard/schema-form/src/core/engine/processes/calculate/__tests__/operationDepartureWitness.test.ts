import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '../../../../__tests__/makeFieldNodeTree';
import { step } from '../../../__tests__/step-reference/step';

it('applies the departing instance’s registered replacement over the same write’s value', () => {
  const calls: string[] = [];
  const resolver = () => {
    calls.push('authored');
    return 'declared';
  };
  const listener = () => {
    calls.push('registered');
    return 'listener';
  };
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      value: {
        type: 'string',
        controls: { active: '../open', inactiveValue: resolver },
      },
    },
  } as const;
  const initial = { open: true, value: 'before' };
  const closing = { open: false, value: 'explicit' };
  const first = step(schema, undefined, { path: '', value: initial });
  const instance = first.readings.get('/value')?.instance;
  if (instance === undefined) throw Error('Expected a live departure resolver');
  const next = step(
    schema,
    first.state,
    { path: '', value: closing },
    {
      inactiveResolvers: new Map([[instance, [listener]]]),
    },
  );
  const referenceCalls = calls.splice(0);
  const { root } = makeFieldNodeTree(schema);
  root.setValue(initial);
  root.find('/value')?.onInactive(listener);
  root.setValue(closing);
  expect(referenceCalls).toStrictEqual(['registered']);
  expect(next.readings.get('/value')?.keptSource).toBe('listener');
  expect(calls).toStrictEqual(referenceCalls);
  expect(root.inactiveValues).toStrictEqual([
    { path: '/value', value: next.readings.get('/value')?.keptSource },
  ]);
});

it('uses a descendant’s selected departure settings under a clearing parent', () => {
  const calls: string[] = [];
  const resolver = () => {
    calls.push('authored');
    return 'after';
  };
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open', unsetOnInactive: true },
        properties: {
          value: { type: 'string', controls: { inactiveValue: resolver } },
        },
      },
    },
  } as const;
  const initial = { open: true, group: { value: 'before' } };
  const first = step(schema, undefined, { path: '', value: initial });
  const next = step(schema, first.state, { path: '/open', value: false });
  const referenceCalls = calls.splice(0);
  const { root } = makeFieldNodeTree(schema);
  root.setValue(initial);
  root.find('/open')?.setValue(false);
  expect(referenceCalls).toStrictEqual(['authored']);
  expect(next.readings.get('/group/value')?.keptSource).toBe('after');
  expect(calls).toStrictEqual(referenceCalls);
  expect(root.inactiveValues).toStrictEqual([
    {
      path: '/group/value',
      value: next.readings.get('/group/value')?.keptSource,
    },
  ]);
});
