// The engine alignment unit turns each pair of readings into one equality.
import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { applySceneStep } from '../../../__tests__/boundary-scenes/fixtures/utils/applySceneStep';
import { startSceneRun } from '../../../__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { createLoopRing } from '../step-reference/fixtures/createLoopRing';
import { stepWithReports } from '../step-reference/stepWithReports';
import type { InactiveResolver } from '../step-reference/types';

it('observes a 33-gate ring beside a growing unrelated array', () => {
  const { schema, value } = createLoopRing(33);
  const engine = startSceneRun({ schema }, value);
  expect(engine.reports).toEqual([]);
  expect(() => applySceneStep(engine, { set: '/on', value: true })).toThrow();
  const members = [
    { path: '/c' },
    ...Array.from({ length: 33 }, (_, index) => ({ path: `/b${33 - index}` })),
  ];
  expect(
    engine.reports.map(({ code, path, details }) => ({
      code,
      path,
      cause: details?.cause,
      members: details?.members,
    })),
  ).toEqual([
    { code: FormErrorCode.BudgetExceeded, path: '/on', cause: 'loop', members },
  ]);
  expect(engine.root.find('/c')?.outputValue).toBe(29);
  expect(engine.root.find('/arr')?.outputValue).toEqual([0]);

  const loaded = stepWithReports(schema, undefined, { kind: 'load', value });
  expect(loaded.reports).toEqual([]);
  const reference = stepWithReports(schema, loaded.result.state, {
    path: '/on',
    value: true,
  });
  expect(reference.reports).toEqual([]);
  expect(reference.result.readings.get('/c')?.output).toBe(33);
  expect(reference.result.readings.get('/arr')?.output).toEqual([0]);
});

it.each([
  { z: 'Z', enginePaths: ['/a', '/z'], referencePaths: ['/z', '/a'] },
  {
    z: { m: 'M' },
    enginePaths: ['/a', '/z', '/z/m'],
    referencePaths: ['/z', '/z/m', '/a'],
  },
])(
  'observes departure order with z = $z',
  ({ z, enginePaths, referencePaths }) => {
    const value = { on: true, z, a: 'A' };
    const schema = (log: (path: string) => void) => {
      const inactiveValue: InactiveResolver = (_, { dataPath }) =>
        log(dataPath);
      const leaf = {
        type: 'string',
        controls: { active: '../on', inactiveValue },
      };
      return {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          z:
            typeof z === 'string'
              ? leaf
              : {
                  type: 'object',
                  controls: { active: '../on', inactiveValue },
                  properties: {
                    m: { type: 'string', controls: { inactiveValue } },
                  },
                },
          a: leaf,
        },
      };
    };
    const engine = startSceneRun({ schema }, value);
    applySceneStep(engine, { set: '/on', value: false });
    expect(engine.log).toEqual(enginePaths);
    expect(engine.reports).toEqual([]);

    const calls: string[] = [];
    const declarations = schema((path) => calls.push(path));
    const loaded = stepWithReports(declarations, undefined, {
      kind: 'load',
      value,
    });
    const reference = stepWithReports(declarations, loaded.result.state, {
      path: '/on',
      value: false,
    });
    expect(calls).toEqual(referencePaths);
    expect(reference.reports).toEqual([]);
  },
);

it.each(['load', 'departure'] as const)(
  'observes declaration failure order during %s',
  (operation) => {
    const fail = (label: string): never => {
      throw new Error(label);
    };
    const isLoad = operation === 'load';
    const schema = {
      type: 'object',
      properties: {
        ...(isLoad ? {} : { on: { type: 'boolean' } }),
        a: {
          type: 'string',
          controls: isLoad
            ? { injectTo: () => fail('a') }
            : { active: '../on', inactiveValue: () => fail('a') },
        },
        b: {
          type: 'number',
          controls: {
            derived: isLoad
              ? '@.fail("b")'
              : '../on === false ? @.fail("b") : 1',
          },
        },
      },
    };
    const context = { fail };
    const value = isLoad ? { a: 'x' } : { on: true, a: 'x' };
    const engine = startSceneRun({ schema, context }, value);
    const loaded = stepWithReports(schema, undefined, {
      kind: 'load',
      value,
      context,
    });
    let reference = loaded;
    if (isLoad) {
      expect(engine.thrownErrors).toEqual([
        `load ${FormErrorCode.MultipleErrors}`,
      ]);
    } else {
      expect(engine.reports).toEqual([]);
      expect(loaded.reports).toEqual([]);
      expect(() =>
        applySceneStep(engine, { set: '/on', value: false }),
      ).toThrow();
      reference = stepWithReports(schema, loaded.result.state, {
        path: '/on',
        value: false,
      });
    }
    expect(engine.reports.map(({ code, path }) => [code, path])).toEqual([
      [FormErrorCode.ExpressionThrew, '/b'],
      [FormErrorCode.ExpressionThrew, '/a'],
    ]);
    expect(
      reference.reports.map((report) =>
        report.kind === 'declaration'
          ? [report.failure.kind, report.failure.path]
          : [report.kind],
      ),
    ).toEqual([
      [isLoad ? 'inject' : 'inactive', '/a'],
      ['derived', '/b'],
    ]);
  },
);

it('observes the named supplier when two derived arrays exhaust their extents', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: 'object',
        properties: {
          deep: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '@.deep()' },
          },
        },
      },
      shallow: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '@.shallow()' },
      },
    },
  };
  const context = () => {
    let deep = 0;
    let shallow = 0;
    return {
      deep: () => Array.from({ length: ++deep }, () => 0),
      shallow: () => Array.from({ length: ++shallow }, () => 0),
    };
  };
  const engine = startSceneRun({ schema, context: context() }, {});
  expect(engine.thrownErrors).toEqual([`load ${FormErrorCode.BudgetExceeded}`]);
  expect(
    engine.reports.map(({ code, path, details }) => ({
      code,
      path,
      cause: details?.cause,
      members: details?.members,
    })),
  ).toEqual([
    {
      code: FormErrorCode.BudgetExceeded,
      path: '',
      cause: 'arrayExpansion',
      members: [{ path: '/shallow' }],
    },
  ]);

  const reference = stepWithReports(schema, undefined, {
    kind: 'load',
    value: {},
    context: context(),
  });
  expect(
    reference.reports.map((report) =>
      report.kind === 'settlement'
        ? [report.error.kind, report.error.members.map(({ path }) => path)]
        : [report.kind],
    ),
  ).toEqual([['solve', ['/x/deep']]]);
});
