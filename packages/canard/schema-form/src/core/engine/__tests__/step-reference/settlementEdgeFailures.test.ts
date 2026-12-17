import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { observeEdge } from './observeEdge';
import { readScene } from './scene-comparison/readScene';
import { step } from './step';

it('keeps each member’s failures in call order and reports them at batch close', () => {
  const throwing = (value: unknown) => {
    if (value === 'bad') throw new Error('bad input');
    return undefined;
  };
  const input = { type: 'string', controls: { injectTo: throwing } } as const;
  const schema = {
    type: 'object',
    properties: { a: input, b: input },
  } as const;
  const load = { a: 'ok', b: 'ok' };
  const before = step(schema, undefined, { kind: 'load', value: load });
  const batch = step(schema, before.state, {
    kind: 'batch',
    writes: [
      { path: '/b', value: 'bad' },
      { path: '/a', value: 'bad' },
      { path: '/b', value: 'ok' },
    ],
  });
  expect(batch.failures?.map(({ path }) => path)).toEqual(['/b', '/a']);
  expect(batch.readings.get('')?.output).toEqual({ a: 'bad', b: 'ok' });

  const { readings } = readScene(
    {
      id: 'batch-defers-declaration-failures',
      origin: 'Failures are delivered by the outer batch edge.',
      schema,
      load,
      steps: [
        { set: '/b', value: 'bad' },
        { note: 'inside' },
        { set: '/a', value: 'bad' },
        { set: '/b', value: 'ok' },
      ],
      probes: ['reports', 'thrown', 'value /b'],
      modes: ['batch'],
      state: 'expected',
      expected: {},
    },
    'batch',
    schema,
    [],
    {},
  );
  expect(readings).toEqual({
    'inside: reports': [],
    'inside: thrown': [],
    'inside: value /b': 'bad',
    reports: [
      `error ${FormErrorCode.ExpressionThrew} batch`,
      `error ${FormErrorCode.ExpressionThrew} batch`,
    ],
    thrown: [`batch ${FormErrorCode.MultipleErrors}`],
    'value /b': 'ok',
  });
});

it('starts a throwing gate off within a reset scope', () => {
  const schema = {
    type: 'object',
    properties: {
      group: {
        properties: {
          input: { type: 'string' },
          field: {
            type: JSON_VALUE_TYPES,
            controls: {
              active: '@.accept(../input)',
              inactiveValue: 'inactive',
            },
          },
        },
      },
    },
  };
  const before = step(schema, undefined, {
    kind: 'load',
    value: { group: { input: 'bad', field: 'loaded' } },
    context: {
      accept(value: unknown) {
        if (value === 'bad') throw new Error('unavailable');
        return true;
      },
    },
  });
  const live = step(schema, before.state, {
    path: '/group/input',
    value: 'ready',
  });
  expect(live.readings.get('/group/field')?.output).toBe('loaded');
  const reset = step(schema, live.state, { kind: 'reset', path: '/group' });
  expect(reset.readings.get('/group/field')).toMatchObject({
    isLive: false,
    keptSource: 'loaded',
  });
  expect(reset.failures?.map(({ path }) => path)).toEqual(['/group/field']);
});

it('reports a throwing interaction predicate while keeping its prior decision', () => {
  const schema = {
    type: 'object',
    properties: {
      mode: { type: JSON_VALUE_TYPES },
      target: {
        type: JSON_VALUE_TYPES,
        controls: { resetInteraction: '@.reset(../mode)' },
      },
    },
  };
  const before = step(schema, undefined, {
    kind: 'load',
    value: { mode: 'always', target: 'held' },
    context: {
      reset(value: unknown) {
        if (value === 'bad') throw new Error('cannot read');
        return true;
      },
    },
  });
  const thrown = step(schema, before.state, { path: '/mode', value: 'bad' });
  expect(thrown.failures).toEqual([
    expect.objectContaining({
      kind: 'resetInteraction',
      schemaPath: '#/properties/target/controls/resetInteraction',
    }),
  ]);
  expect(observeEdge(before.state, thrown).interactionResets).toEqual([]);
  const successful = step(schema, thrown.state, {
    path: '/mode',
    value: 'again',
  });
  expect(successful.failures).toBeUndefined();
  expect(observeEdge(thrown.state, successful).interactionResets).toEqual([]);
});

it('reports a throwing departure resolver after committing the held source', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: JSON_VALUE_TYPES },
      target: {
        type: JSON_VALUE_TYPES,
        controls: {
          active: '../open === true',
          inactiveValue: () => {
            throw new Error('cannot resolve');
          },
        },
      },
    },
  };
  const before = step(schema, undefined, {
    kind: 'load',
    value: { open: true, target: 'held' },
  });
  const thrown = step(schema, before.state, { path: '/open', value: false });
  expect(thrown.readings.get('/target')).toMatchObject({
    isLive: false,
    keptSource: 'held',
  });
  expect(thrown.failures).toEqual([
    expect.objectContaining({
      kind: 'inactive',
      schemaPath: '#/properties/target/controls/inactiveValue',
    }),
  ]);
});
