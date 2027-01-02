// Exercise the model's discovery and report orders through the mounted engine.
import { expect, it } from 'vitest';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { applySceneStep } from '../../../__tests__/boundary-scenes/fixtures/utils/applySceneStep';
import { startSceneRun } from '../../../__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { createLoopRing } from '../step-reference/fixtures/createLoopRing';
import { stepWithReports } from '../step-reference/stepWithReports';

it.each([
  { readsItem: false, description: 'reuses an unrelated ring' },
  { readsItem: true, description: 'restarts a ring that gains an item reader' },
])('$description on a write and a fresh load', ({ readsItem }) => {
  const { schema, value } = createLoopRing(33, readsItem);
  const next = { ...value, on: true };
  const edited = startSceneRun({ schema }, value);
  expect(edited.reports).toEqual([]);
  try {
    applySceneStep(edited, { set: '/on', value: true });
  } catch (error) {
    if (
      !(error instanceof SchemaFormError) ||
      error.code !== FormErrorCode.BudgetExceeded
    )
      throw error;
  }
  const fresh = startSceneRun({ schema }, next);
  const loaded = stepWithReports(schema, undefined, { kind: 'load', value });
  expect(loaded.reports).toEqual([]);
  const editedReference = stepWithReports(schema, loaded.result.state, {
    path: '/on',
    value: true,
  });
  const freshReference = stepWithReports(schema, undefined, {
    kind: 'load',
    value: next,
  });
  const expectedMembers = readsItem
    ? [
        { path: '/c' },
        ...Array.from({ length: 33 }, (_, index) => ({
          path: `/b${33 - index}`,
        })),
      ]
    : undefined;
  for (const [engine, reference] of [
    [edited, editedReference],
    [fresh, freshReference],
  ] as const) {
    const { readings, error } = reference.result;
    expect(error?.members.map(({ path }) => ({ path }))).toEqual(
      expectedMembers,
    );
    expect(readings.get('/c')?.output).toBe(readsItem ? 29 : 33);
    expect(readings.get('/arr')?.output).toEqual(readsItem ? [{ x: 0 }] : [0]);
    expect({
      reports: engine.reports.map(({ code, details }) => [
        code,
        details?.cause,
        details?.members,
      ]),
      c: engine.root.find('/c')?.outputValue,
      arr: engine.root.find('/arr')?.outputValue,
    }).toEqual({
      reports: error
        ? [[FormErrorCode.BudgetExceeded, 'loop', expectedMembers]]
        : [],
      c: readings.get('/c')?.output,
      arr: readings.get('/arr')?.output,
    });
  }
});

it('observes declaration failure order during load', () => {
  const fail = (label: string): never => {
    throw new Error(label);
  };
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'string', controls: { inject: () => fail('a') } },
      b: { type: 'number', controls: { derived: '@.fail("b")' } },
    },
  };
  const context = { fail };
  const value = { a: 'x' };
  const engine = startSceneRun({ schema, context }, value);
  const reference = stepWithReports(schema, undefined, {
    kind: 'load',
    value,
    context,
  });
  expect(engine.thrownErrors).toEqual([`load ${FormErrorCode.MultipleErrors}`]);
  expect(engine.reports.map(({ code, path }) => [code, path])).toEqual(
    reference.reports.map((report) =>
      report.kind === 'declaration'
        ? [FormErrorCode.ExpressionThrew, report.failure.path]
        : [report.kind],
    ),
  );
});

it('reports an earlier reaction before repeated and later formula failures', () => {
  const fail = (): never => {
    throw new Error('declaration failed');
  };
  const formula = { type: 'number', controls: { derived: '@.fail()' } };
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'string', controls: { inject: fail } },
      list: { type: 'array', items: formula },
      z: formula,
    },
  };
  const value = { a: 'a', list: Array.from({ length: 11 }, () => 0) };
  const engine = startSceneRun({ schema, context: { fail } }, value);
  expect(engine.reports.map(({ path }) => path)).toEqual([
    '/a',
    ...Array.from({ length: 11 }, (_, index) => `/list/${index}`),
    '/z',
  ]);
});
