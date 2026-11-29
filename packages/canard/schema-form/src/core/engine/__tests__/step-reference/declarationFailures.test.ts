import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it('starts a throwing gate off, retains its last decision, and retries on a later operation', () => {
  const schema: Schema = {
    properties: {
      gate: { type: 'string' },
      branch: {
        type: 'string',
        controls: { active: '@.permit(../gate)', inactiveValue: 'replacement' },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { gate: 'fail', branch: 'held' },
    context: {
      permit: (value: unknown) => {
        if (value === 'fail') throw new Error('gate failure');
        return value === 'on';
      },
    },
  });
  const report = {
    kind: 'gate',
    path: '/branch',
    schemaPath: '#/properties/branch/controls/active',
  };
  expect(loaded.readings.get('/branch')).toMatchObject({
    isLive: false,
    keptSource: 'held',
  });
  expect(loaded.failures).toEqual([expect.objectContaining(report)]);

  const admitted = step(schema, loaded.state, { path: '/gate', value: 'on' });
  expect(admitted.readings.get('/branch')?.output).toBe('held');
  expect(admitted.failures).toBeUndefined();

  const thrown = step(schema, admitted.state, { path: '/gate', value: 'fail' });
  expect(thrown.readings.get('/branch')?.output).toBe('held');
  expect(thrown.failures).toEqual([expect.objectContaining(report)]);

  const closed = step(schema, thrown.state, { path: '/gate', value: 'off' });
  expect(closed.readings.get('/branch')).toMatchObject({
    isLive: false,
    keptSource: 'replacement',
  });
  expect(closed.failures).toBeUndefined();
});

it('turns an undecided direct gate off when its first evaluation throws', () => {
  const result = step(
    { properties: { branch: { controls: { active: '@.permit()' } } } },
    undefined,
    {
      kind: 'load',
      value: { branch: 'held' },
      context: {
        permit: () => {
          throw new Error('no decision');
        },
      },
    },
    { undecidedDirectStartsLive: true },
  );
  expect(result.readings.get('/branch')).toMatchObject({
    isLive: false,
    output: undefined,
    keptSource: 'held',
  });
  expect(result.failures).toEqual([
    expect.objectContaining({
      kind: 'gate',
      schemaPath: '#/properties/branch/controls/active',
    }),
  ]);
});

it('keeps a failed formula and drops a failed callback while successful declarations decide', () => {
  const schema: Schema = {
    properties: {
      input: {
        type: 'string',
        controls: {
          injectTo: (value: unknown) => {
            if (value === 'fail') throw new Error('handler failure');
            return { '/log': value };
          },
        },
      },
      computed: {
        type: 'string',
        controls: { derived: '@.calculate(../input)' },
      },
      log: { type: 'string' },
      receipt: { controls: { derived: '../input' } },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { input: 'first' },
    context: {
      calculate: (input: unknown) => {
        if (input === 'fail') throw new Error('formula failure');
        return input;
      },
    },
  });
  const thrown = step(schema, loaded.state, { path: '/input', value: 'fail' });
  expect(thrown.readings.get('')?.output).toEqual({
    input: 'fail',
    computed: 'first',
    log: 'first',
    receipt: 'fail',
  });
  expect(thrown.failures).toEqual([
    expect.objectContaining({
      kind: 'inject',
      schemaPath: '#/properties/input/controls/injectTo',
    }),
    expect.objectContaining({
      kind: 'derived',
      schemaPath: '#/properties/computed/controls/derived',
    }),
  ]);
  const next = step(schema, thrown.state, { path: '/input', value: 'next' });
  expect(next.failures).toBeUndefined();
  expect(next.readings.get('')?.output).toEqual({
    input: 'next',
    computed: 'next',
    log: 'next',
    receipt: 'next',
  });
});

it('clears the failure when later default steps let the same gate succeed', () => {
  const schema: Schema = {
    properties: {
      first: { default: 'a' },
      second: { default: 'b' },
      branch: { controls: { active: '@.permit((../first), ../second)' } },
    },
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { branch: 'held' },
    context: {
      permit: (first: unknown, second: unknown) => {
        if (!first || !second) throw new Error('incomplete inputs');
        return true;
      },
    },
  });
  expect(result.failures).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    first: 'a',
    second: 'b',
    branch: 'held',
  });
});

it('reports the last cause of a declaration that fails again after a default', () => {
  const result = step(
    {
      properties: {
        input: { default: 'filled' },
        branch: { controls: { active: '@.permit(../input)' } },
      },
    },
    undefined,
    {
      kind: 'load',
      value: {},
      context: {
        permit: (value: unknown) => {
          throw new Error(
            value === undefined ? 'missing input' : 'filled input',
          );
        },
      },
    },
  );
  expect(result.failures).toEqual([
    expect.objectContaining({
      kind: 'gate',
      schemaPath: '#/properties/branch/controls/active',
      cause: new Error('filled input'),
    }),
  ]);
});
