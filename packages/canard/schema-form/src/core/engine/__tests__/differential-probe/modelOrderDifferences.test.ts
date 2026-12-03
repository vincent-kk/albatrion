// The engine alignment unit turns each pair of readings into one equality.
import { expect, it } from 'vitest';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import { applySceneStep } from '../../../__tests__/boundary-scenes/fixtures/utils/applySceneStep';
import { startSceneRun } from '../../../__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { createLoopRing } from '../step-reference/fixtures/createLoopRing';
import { stepWithReports } from '../step-reference/stepWithReports';
import type { InactiveResolver } from '../step-reference/types';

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

it.each([
  { z: 'Z' },
  { z: { m: 'M' } },
])(
  'observes departure order with z = $z',
  ({ z }) => {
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
    expect(engine.log).toEqual(calls);
    expect(engine.reports).toEqual([]);
    expect(reference.reports).toEqual([]);
  },
);

it('departs array items by position and their children by authored order', () => {
  const schema = (log: (path: string) => void) => {
    const inactiveValue: InactiveResolver = (_, { dataPath }) => log(dataPath);
    const leaf = { type: 'string', controls: { inactiveValue } };
    return {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../on' },
          items: {
            type: 'object',
            properties: {
              b: leaf,
              a: leaf,
            },
          },
        },
      },
    };
  };
  const value = {
    on: true,
    list: Array.from({ length: 11 }, () => ({ a: 'a', b: 'b' })),
  };
  const engine = startSceneRun({ schema }, value);
  applySceneStep(engine, { set: '/on', value: false });

  const calls: string[] = [];
  const declarations = schema((path) => calls.push(path));
  const loaded = stepWithReports(declarations, undefined, {
    kind: 'load',
    value,
  });
  stepWithReports(declarations, loaded.result.state, {
    path: '/on',
    value: false,
  });
  expect(calls).toEqual(
    Array.from({ length: 11 }, (_, index) => [
      `/list/${index}/b`,
      `/list/${index}/a`,
    ]).flat(),
  );
  expect(engine.log).toEqual(calls);
});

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
    expect(engine.reports.map(({ code, path }) => [code, path])).toEqual(
      reference.reports.map((report) =>
        report.kind === 'declaration'
          ? [FormErrorCode.ExpressionThrew, report.failure.path]
          : [report.kind],
      ),
    );
  },
);

it('reports an earlier reaction before repeated and later formula failures', () => {
  const fail = (): never => {
    throw new Error('declaration failed');
  };
  const formula = { type: 'number', controls: { derived: '@.fail()' } };
  const schema = {
    type: 'object',
    properties: {
      a: { type: 'string', controls: { injectTo: fail } },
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

it('reports the authored inactive fallback before registered resolver failures in numeric order', () => {
  const fail = (): never => {
    throw new Error('resolver failed');
  };
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      a: {
        type: 'string',
        controls: { active: '../on', inactiveValue: fail },
      },
    },
  };
  const engine = startSceneRun({ schema }, { on: true, a: 'a' });
  const field = engine.root.find('/a');
  if (!field) throw new Error('Missing departing field');
  for (let index = 0; index < 11; index++) field.onInactive(() => fail());
  expect(() => applySceneStep(engine, { set: '/on', value: false })).toThrow();
  expect(engine.reports.map(({ schemaPath }) => schemaPath)).toEqual([
    '#/properties/a/controls/inactiveValue',
    ...Array.from(
      { length: 11 },
      (_, index) => `#/properties/a/onInactive/${index}`,
    ),
  ]);
});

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
