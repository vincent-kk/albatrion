import { expect, it } from 'vitest';

import { createFailureTracker } from './settleInput/createFailureTracker';
import { step } from './step';
import { stepWithReports } from './stepWithReports';

/** Throw whichever declaration label called this context function. */
function fail(label: string): never {
  throw new Error(label);
}

it('reports two Solve failures in authored order', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'number', controls: { derived: '../b + @.fail("a")' } },
      b: { type: 'number', controls: { derived: '@.fail("b")' } },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: {},
    context: { fail },
  });
  expect(loaded.failures?.map(({ path }) => path)).toEqual(['/a', '/b']);
});

it('reports a preceding handler before a later formula failure', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'string', controls: { injectTo: () => fail('a') } },
      b: { type: 'number', controls: { derived: '@.fail("b")' } },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { a: 'x' },
    context: { fail },
  });
  expect(loaded.failures?.map(({ kind, path }) => [kind, path])).toEqual([
    ['inject', '/a'],
    ['derived', '/b'],
  ]);
});

it('reports a preceding departure before a later formula failure', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      a: {
        type: 'string',
        controls: { active: '../on', inactiveValue: () => fail('a') },
      },
      b: {
        type: 'number',
        controls: { derived: '../on === false ? @.fail("b") : 1' },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { on: true, a: 'x' },
    context: { fail },
  });
  const result = step(schema, loaded.state, { path: '/on', value: false });
  expect(result.failures?.map(({ kind, path }) => [kind, path])).toEqual([
    ['inactive', '/a'],
    ['derived', '/b'],
  ]);
});

it('reports array occurrences in numeric order', () => {
  const schema = {
    type: 'array',
    items: {
      type: 'number',
      controls: { derived: '@.fail("item")' },
    },
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: Array.from({ length: 12 }, () => null),
    context: { fail },
  });
  expect(result.failures?.map(({ path }) => path)).toEqual(
    Array.from({ length: 12 }, (_, index) => `/${index}`),
  );
});

it('orders separately evaluated targets that share an authored occurrence', () => {
  const tracker = createFailureTracker((_, target) => ({
    occurrence: ['root'],
    target: target === undefined ? undefined : ['items', target],
  }));
  const failure = {
    kind: 'gate' as const,
    schemaPath: '#/properties/root/controls/active',
    path: '/root',
    instance: 1,
    declaration: 2,
    cause: new Error('gate failed'),
  };
  tracker.recordFailure(failure, 10);
  tracker.recordFailure(failure, 2);
  expect(tracker.reports().failures?.map(({ target }) => target)).toEqual([
    2, 10,
  ]);
});

it('orders two failing departure clauses of the same field declaration by schema path', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      a: {
        type: 'string',
        controls: { active: '../on', inactiveValue: () => fail('authored') },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { on: true, a: 'x' },
  });
  const instance = loaded.readings.get('/a')?.instance;
  if (instance === undefined) throw new Error('Missing departure instance');
  const result = step(
    schema,
    loaded.state,
    { path: '/on', value: false },
    { inactiveResolvers: new Map([[instance, [() => fail('registered')]]]) },
  );
  expect(result.failures?.map(({ schemaPath }) => schemaPath)).toEqual([
    '#/properties/a/controls/inactiveValue',
    '#/properties/a/onInactive/0',
  ]);
  expect(result.failures?.[0]?.declaration).toBe(
    result.failures?.[1]?.declaration,
  );
});

it('keeps each batch member’s diagnostics together and ends a failed member with its budget error', () => {
  const schema = {
    type: 'object',
    properties: {
      mode: { type: 'string' },
      a: {
        type: 'number',
        controls: { derived: '../mode === "ok" ? 1 : @.fail("a")' },
      },
      b: {
        type: 'number',
        controls: { derived: '../mode === "loop" ? 1 - (../b ?? 0) : 0' },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { mode: 'ok' },
    context: { fail },
  });
  const { reports } = stepWithReports(schema, loaded.state, {
    kind: 'batch',
    writes: [
      { kind: 'setHeld', instance: -1, value: 'refused' },
      { path: '/mode', value: 'loop' },
      { path: '/mode', value: 'later' },
    ],
  });
  expect(reports).toEqual([
    { kind: 'warning', warning: 'detached-write' },
    { kind: 'declaration', failure: expect.objectContaining({ path: '/a' }) },
    {
      kind: 'settlement',
      error: {
        kind: 'solve',
        members: [expect.objectContaining({ path: '/b' })],
      },
    },
    { kind: 'declaration', failure: expect.objectContaining({ path: '/a' }) },
  ]);
});
