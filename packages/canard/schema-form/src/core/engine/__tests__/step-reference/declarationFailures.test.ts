import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';
import type { Schema } from './types';

it('turns a throwing gate off and applies the ordinary departure policy', () => {
  const schema: Schema = {
    type: 'object',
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
        if (value === 'fail' || value === 'still fails')
          throw new Error('gate failure');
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
  expect(thrown.readings.get('/branch')).toMatchObject({
    isLive: false,
    output: undefined,
    keptSource: 'replacement',
  });
  expect(thrown.failures).toEqual([expect.objectContaining(report)]);

  const again = step(schema, thrown.state, {
    path: '/gate',
    value: 'still fails',
  });
  expect(again.readings.get('/branch')).toMatchObject({
    isLive: false,
    output: undefined,
    keptSource: 'replacement',
  });
  expect(again.failures).toEqual([expect.objectContaining(report)]);

  const closed = step(schema, again.state, { path: '/gate', value: 'off' });
  expect(closed.readings.get('/branch')).toMatchObject({
    isLive: false,
    keptSource: 'replacement',
  });
  expect(closed.failures).toBeUndefined();
});

it('turns an undecided direct gate off when its first evaluation throws', () => {
  const result = step(
    {
      type: 'object',
      properties: {
        branch: { type: JSON_VALUE_TYPES, controls: { active: '@.permit()' } },
      },
    },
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

it('reports a still-throwing gate after an unrelated write', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      gate: { type: 'string' },
      branch: {
        type: 'string',
        controls: { active: '@.permit(../gate)' },
      },
      unrelated: { type: 'number' },
    },
  };
  const cause = new Error('gate failure');
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { gate: 'fail', branch: 'held', unrelated: 0 },
    context: {
      permit: (value: unknown) => {
        if (value === 'fail') throw cause;
        return true;
      },
    },
  });
  const written = step(schema, loaded.state, { path: '/unrelated', value: 1 });
  const report = expect.objectContaining({
    kind: 'gate',
    path: '/branch',
    schemaPath: '#/properties/branch/controls/active',
    cause,
  });
  expect(loaded.failures).toEqual([report]);
  expect(written.failures).toEqual([report]);
  expect(written.readings.get('/branch')).toMatchObject({
    isLive: false,
    keptSource: 'held',
  });
  expect(written.readings.get('')?.output).toEqual({
    gate: 'fail',
    unrelated: 1,
  });
});

it('keeps a failed formula and drops a failed callback while successful declarations decide', () => {
  const schema: Schema = {
    type: 'object',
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
      receipt: { type: JSON_VALUE_TYPES, controls: { derived: '../input' } },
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
  expect(
    [...thrown.state.memory.keys.values()].map(({ inputs }) => inputs),
  ).toContainEqual([loaded.state.context, 'first']);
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
    type: 'object',
    properties: {
      first: { type: JSON_VALUE_TYPES, default: 'a' },
      second: { type: JSON_VALUE_TYPES, default: 'b' },
      branch: {
        type: JSON_VALUE_TYPES,
        controls: { active: '@.permit((../first), ../second)' },
      },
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
      type: 'object',
      properties: {
        input: { type: JSON_VALUE_TYPES, default: 'filled' },
        branch: {
          type: JSON_VALUE_TYPES,
          controls: { active: '@.permit(../input)' },
        },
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
