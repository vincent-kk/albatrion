import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { play } from './play';
import { step } from './step';

it('a container default supplies an initial value ahead of its derived child', () => {
  const schema = {
    properties: {
      o: {
        default: { b: 2, d: 9 },
        properties: {
          b: {},
          d: { controls: { derived: '1' } },
        },
      },
    },
  };
  const result = play(schema, {});
  expect(result.readings.get('/o')).toMatchObject({
    keptSource: {},
    output: { b: 2, d: 9 },
  });
  expect(result.readings.get('/o/d')?.keptSource).toBe(9);
});

it('solves item declarations before handlers see a formula-provided array', () => {
  const schema = {
    properties: {
      n: {},
      rows: {
        controls: {
          derived:
            'Array.from({length: ../n ?? 0}, (_, index) => ({qty: index + 2}))',
        },
        items: {
          properties: {
            qty: {},
            total: {
              controls: {
                derived: '../qty * 3',
                injectTo: 'v => ({"../../../seen": v})',
              },
            },
          },
        },
      },
      seen: {},
    },
  };
  const grown = play(schema, { n: 0 }, { path: '/n', value: 2 });
  expect(grown.error).toBeUndefined();
  expect(grown.readings.get('/rows')?.output).toEqual([
    { qty: 2, total: 6 },
    { qty: 3, total: 9 },
  ]);
  expect(grown.readings.get('/rows')?.keptSource).toEqual([
    { qty: 2, total: 6 },
    { qty: 3, total: 9 },
  ]);
  expect(grown.calls.map(({ value }) => value)).toEqual([6, 9]);
  const shorter = step(schema, grown.state, { path: '/n', value: 1 });
  expect(shorter.readings.get('/rows')?.output).toEqual([{ qty: 2, total: 6 }]);
  expect(shorter.readings.has('/rows/1')).toBe(false);
  expect(shorter.calls).toEqual([]);
});

it('uses the child formula over its derived object base', () => {
  const schema = {
    properties: {
      o: {
        controls: { derived: '({a: 2, b: 9})' },
        properties: {
          a: {},
          b: { controls: { derived: '../a * 3' } },
        },
      },
      summary: { controls: { derived: '../o/b' } },
    },
  };
  const result = play(schema, {});
  expect(result.readings.get('/o')?.output).toEqual({ a: 2, b: 6 });
  expect(result.readings.get('/summary')?.output).toBe(6);
});

it('rolls back inactive array contents written earlier in the same injection layer', () => {
  const schema = {
    properties: {
      go: {
        controls: {
          injectTo:
            'v => v ? ({"../box/rows": [99], "../box": {open: true}}) : ({})',
        },
      },
      box: {
        properties: {
          open: {},
          rows: { items: {}, controls: { active: '../open' } },
        },
      },
    },
  };
  const result = play(
    schema,
    { box: { open: false, rows: [8, 9] } },
    { path: '/go', value: true },
  );
  expect(result.readings.get('/box')?.output).toEqual({
    open: true,
    rows: [8, 9],
  });
});

it('commits the first solved sources and readings after late budget exhaustion', () => {
  const schema = {
    properties: {
      o: { properties: { x: {}, p: { controls: { derived: '../x' } } } },
      cycle: {
        controls: {
          injectTo: 'v => typeof v === "number" ? ({"../cycle": 1 - v}) : ({})',
        },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { o: { x: 0 } },
  });
  const failed = step(schema, loaded.state, {
    kind: 'batch',
    writes: [
      { path: '/o', value: { x: 1, p: 9 } },
      { path: '/cycle', value: 0 },
    ],
  });
  expect(failed.error?.kind).toBe('inject');
  expect(failed.readings.get('')?.output).toEqual({
    o: { x: 1, p: 1 },
    cycle: 0,
  });
  expect(failed.readings.get('/o/p')?.keptSource).toBe(1);
  expect(failed.state.sources.children.get('o')?.children.get('p')?.raw).toBe(
    1,
  );
});

it('refuses the shorter pointer to an undeclared array member', () => {
  const schema = {
    properties: {
      rows: {
        items: {
          properties: {
            v: { controls: { injectTo: 'x => ({"../../win": x})' } },
          },
        },
      },
      win: {},
    },
  };
  const rows = [{ v: 'A' }, { v: 'B' }];
  const result = play(schema, { rows: [] }, { path: '/rows', value: rows });
  expect(result.readings.get('')?.output).toEqual({ rows });
  expect(result.error).toBeUndefined();
  expect(result.failures).toMatchObject(
    ['/rows/0/v', '/rows/1/v'].map((sourcePath) => ({
      code: FormErrorCode.InjectTargetMissing,
      origin: 'write',
      path: '/rows/win',
      details: { cause: '../../win', sourcePath },
    })),
  );
});
