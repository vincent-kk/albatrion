import { describe, expect, it } from 'vitest';

import { compileSchema } from './compileSchema';
import { components } from './components';
import { createLineage } from './createLineage';
import { createSlot } from './createSlot';
import { equations } from './equations';
import { listFields } from './listFields';
import { step } from './step';
import type { TraceEvent } from './traceTypes';
import type {
  Flags,
  FormContext,
  Operation,
  Result,
  Schema,
  State,
} from './types';

/** Calls of the probe context functions in the operation being run. */
const probeCalls: string[] = [];

/** JSON of a read value, with `undefined` spelled out. */
const show = (value: unknown) =>
  value === undefined ? 'undefined' : JSON.stringify(value);

/**
 * Context functions the scenes' expressions call; each records its call.
 * `f` holds while its read is present; `t` is a twin gate that stays active; `lt` holds below 3;
 * `boom` throws on `"x"`; `big` throws on a positive number; `k` marks order.
 * @param extra - Further context members.
 * @returns A fresh context object.
 */
const probes = (extra: FormContext = {}): FormContext => {
  const record = (name: string, value: unknown) =>
    probeCalls.push(name + '(' + show(value) + ')');
  return {
    f: (value: unknown) => (
      record('f', value),
      value !== undefined && value !== null && value !== '' && value !== false
    ),
    t: (value: unknown) => (record('t', value), true),
    lt: (value: unknown) => (
      record('lt', value),
      typeof value !== 'number' || value < 3
    ),
    boom: (value: unknown) => {
      record('boom', value);
      if (value === 'x') throw new Error('Flag expression failed');
      return true;
    },
    big: (value: unknown) => {
      record('big', value);
      if (typeof value === 'number' && value > 0)
        throw new Error('Big expression failed');
      return true;
    },
    k: (value: unknown) => (record('k', value), true),
    ...extra,
  };
};

/** What one operation of a scene gives. */
interface Observation {
  /** Flags of the watched paths; absent when the field selects no flag control. */
  flags: Record<string, Flags | undefined>;
  /** Flag calls per layout pass, from the trace, as `host schemaPath`. */
  flagCalls: string[][];
  /** Probe function calls in call order, flags and gates alike. */
  probeCalls: string[];
  /** Surviving failures as `kind schemaPath`. */
  failures: string[];
  /** Budget members of a failed settlement. */
  budget?: string[];
}

/**
 * Load a scene and run its operations through the reference.
 * @param schema - Authored form.
 * @param value - Load data.
 * @param context - Load context.
 * @param operations - Operations after the load.
 * @param watched - Pointers whose flags are observed.
 * @returns One observation for the load and one per operation.
 */
const play = (
  schema: Schema,
  value: unknown,
  context: FormContext,
  operations: readonly Operation[],
  watched: readonly string[],
): Observation[] => {
  let state: State | undefined;
  return [{ kind: 'load', value, context } as Operation, ...operations].map(
    (operation) => {
      probeCalls.length = 0;
      const flagEvents: Extract<TraceEvent, { kind: 'flags' }>[] = [];
      const result: Result = step(schema, state, operation, {}, 0, (event) => {
        if (event.kind === 'flags') flagEvents.push(event);
      });
      state = result.state;
      return {
        flags: Object.fromEntries(
          watched.map((path) => [path, result.readings.get(path)?.flags]),
        ),
        flagCalls: flagEvents.map(({ calls }) =>
          calls.map(({ path, schemaPath }) => (path || '/') + ' ' + schemaPath),
        ),
        probeCalls: [...probeCalls],
        failures: (result.failures ?? []).map(
          ({ kind, schemaPath }) => kind + ' ' + schemaPath,
        ),
        ...(result.error && {
          budget: result.error.members.map(({ path }) => path),
        }),
      };
    },
  );
};

/** Flags with `visible` as given and both locks off. */
const visible = (value: boolean): Flags => ({
  visible: value,
  readOnly: false,
  disabled: false,
});

/** A flag host `h` reading `read`, and its twin gate `t` reading the same address. */
const flagPair = (read: string) => ({
  h: { type: 'string', controls: { visible: `@.f(${read})` } },
  t: { type: 'string', controls: { active: `@.t(${read})` } },
});

/** The flag call of `h`'s own `visible` in one layout pass. */
const H = ['/h #/properties/h/controls/visible'];

describe('a flag expression is an equation of the relation, a sink', () => {
  it('reads a gated sibling (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          g: { type: 'number', controls: { active: '../on' } },
          ...flagPair('../g'),
        },
      },
      { on: true, g: 1 },
      probes(),
      [
        { path: '/g', value: 2 },
        { path: '/on', value: false },
        { path: '/on', value: true },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      true,
      true,
      false,
      true,
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [H],
      [H],
      [H],
    ]);
  });

  it('reads a sibling that is not live at load (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          g: { type: 'number', controls: { active: '../on' } },
          ...flagPair('../g'),
        },
      },
      { on: false, g: 1 },
      probes(),
      [
        { path: '/on', value: true },
        { path: '/g', value: 3 },
        { path: '/on', value: false },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [H],
      [H],
      [H],
    ]);
  });

  it('reads a virtual group address as absent and is not called again (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          a: { type: 'string' },
          b: { type: 'string' },
          ...flagPair('../pair'),
        },
        options: { virtual: { pair: { fields: ['a', 'b'] } } },
      },
      { a: 'x', b: 'y' },
      probes(),
      [
        { path: '/a', value: 'z' },
        { path: '/b', value: '' },
        { path: '/a', value: undefined },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [[]],
      [[]],
      [[]],
    ]);
  });

  it('reads a position hidden by trailing trimming (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          list: {
            type: 'array',
            items: { type: ['string', 'null'] },
            options: { omitTrailingEmpty: true },
          },
          ...flagPair('../list/2'),
        },
      },
      { list: ['a', 'b', 'c'] },
      probes(),
      [
        { path: '/list/2', value: null },
        { path: '/list/1', value: null },
        { path: '/list/2', value: 'c' },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [H],
      [[]],
      [H],
    ]);
  });

  it('reads an item by index across a front insert and a removal (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          list: { type: 'array', items: { type: 'string' } },
          ...flagPair('../list/0'),
        },
      },
      { list: ['a', 'b'] },
      probes(),
      [
        { kind: 'insert', path: '/list', index: 0, value: 'z' },
        { kind: 'remove', path: '/list', index: 0 },
      ],
      ['/h'],
    );
    expect(
      steps.map(({ probeCalls }) =>
        probeCalls.filter((call) => call.startsWith('f')),
      ),
    ).toEqual([['f("a")'], ['f("z")'], ['f("a")']]);
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('reads its own host under a formula (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          a: { type: 'number' },
          h: {
            type: 'number',
            controls: {
              derived: '../a > 0 ? ../a : null',
              visible: '@.f(../h)',
            },
          },
          t: { type: 'string', controls: { active: '@.t(../h)' } },
        },
      },
      { a: 1 },
      probes(),
      [
        { path: '/a', value: 2 },
        { path: '/a', value: 0 },
        { path: '/a', value: 3 },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      true,
      true,
      false,
      true,
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [H],
      [H],
      [H],
    ]);
  });

  it('reads an object whose child a later gate removes (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          o: {
            type: 'object',
            properties: {
              x: { type: 'string', controls: { active: '../../on' } },
              y: { type: 'string' },
            },
          },
          ...flagPair('../o'),
          on: { type: 'boolean' },
        },
      },
      { o: { x: 'x', y: 'y' }, on: true },
      probes(),
      [
        { path: '/on', value: false },
        { path: '/on', value: true },
      ],
      ['/h'],
    );
    expect(
      steps.map(({ probeCalls }) =>
        probeCalls.filter((call) => call.startsWith('f')),
      ),
    ).toEqual([
      ['f({"x":"x","y":"y"})'],
      ['f({"y":"y"})'],
      ['f({"x":"x","y":"y"})'],
    ]);
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('is called by every context change and by no write it does not read (X1)', () => {
    const steps = play(
      {
        type: 'object',
        properties: { u: { type: 'string' }, ...flagPair('@.v') },
      },
      { u: 'u' },
      probes({ v: 1 }),
      [
        { kind: 'context', value: probes({ v: 2 }) },
        { kind: 'context', value: probes({ v: 2 }) },
        { path: '/u', value: 'w' },
        { kind: 'context', value: probes() },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [H],
      [H],
      [[]],
      [H],
    ]);
  });

  it('follows the liveness and selection of the fields it is declared for (X2)', () => {
    const ownFragment = play(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          k: { type: 'string' },
          h: {
            type: 'string',
            allOf: [{ controls: { active: '../on', visible: '@.f(../k)' } }],
          },
        },
      },
      { on: false, k: 'k', h: 'h' },
      probes(),
      [
        { path: '/on', value: true },
        { path: '/k', value: 'j' },
        { path: '/on', value: false },
      ],
      ['/h'],
    );
    expect(ownFragment.map(({ flags }) => flags['/h'])).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(ownFragment.flatMap(({ probeCalls }) => probeCalls)).toEqual([]);

    const parentFragment = play(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          k: { type: 'string' },
          h: { type: 'string' },
        },
        allOf: [
          {
            if: { properties: { on: { const: true } } },
            then: { properties: { h: { controls: { visible: '@.f(../k)' } } } },
          },
        ],
      },
      { on: false, k: 'k', h: 'h' },
      probes(),
      [
        { path: '/on', value: true },
        { path: '/k', value: '' },
        { path: '/on', value: false },
      ],
      ['/h'],
    );
    expect(parentFragment.map(({ flags }) => flags['/h'])).toEqual([
      undefined,
      visible(true),
      visible(false),
      undefined,
    ]);
    const then = ['/h #/allOf/0/then/properties/h/controls/visible'];
    expect(parentFragment.map(({ flagCalls }) => flagCalls)).toEqual([
      [[]],
      [then],
      [then],
      [[]],
    ]);

    const scalarParent = play(
      {
        type: 'object',
        properties: {
          p: {
            type: ['object', 'string'],
            properties: {
              c: { type: 'string', controls: { visible: '@.f(../c)' } },
            },
          },
        },
      },
      { p: { c: 'c' } },
      probes(),
      [
        { path: '/p', value: 'scalar' },
        { path: '/p', value: { c: 'd' } },
      ],
      ['/p/c'],
    );
    expect(scalarParent.map(({ flags }) => flags['/p/c'])).toEqual([
      visible(true),
      undefined,
      visible(true),
    ]);
    expect(scalarParent.map(({ probeCalls }) => probeCalls)).toEqual([
      ['f("c")'],
      [],
      ['f("d")'],
    ]);

    const items = play(
      {
        type: 'object',
        properties: {
          n: { type: 'string' },
          list: {
            type: 'array',
            items: { type: 'string', controls: { visible: '@.f(../../n)' } },
          },
        },
      },
      { n: 'n', list: ['a'] },
      probes(),
      [
        { kind: 'push', path: '/list', value: 'b' },
        { kind: 'remove', path: '/list', index: 0 },
      ],
      ['/list/0', '/list/1'],
    );
    expect(items.map(({ flags }) => flags)).toEqual([
      { '/list/0': visible(true), '/list/1': undefined },
      { '/list/0': visible(true), '/list/1': visible(true) },
      { '/list/0': visible(true), '/list/1': undefined },
    ]);
    const item = '#/properties/list/items/controls/visible';
    expect(items.map(({ flagCalls }) => flagCalls)).toEqual([
      [['/list/0 ' + item]],
      [['/list/1 ' + item]],
      [['/list/0 ' + item]],
    ]);
  });

  it('is evaluated on each layout of a Solve and reused when its reads agree (X5)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          n: { type: 'number' },
          list: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '../n > 0 ? [1, 2, 3] : []' },
          },
          h: { type: 'string', controls: { visible: '@.f(../list/2)' } },
        },
      },
      { n: 0 },
      probes(),
      [
        { path: '/n', value: 1 },
        { path: '/n', value: 0 },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      false,
      true,
      false,
    ]);
    expect(steps.map(({ probeCalls }) => probeCalls)).toEqual([
      ['f(undefined)'],
      ['f(3)'],
      ['f(undefined)'],
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [H, []],
      [H],
    ]);
  });

  it('contributes nothing when it throws, and is retried in every Solve (X6)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          a: {
            type: 'string',
            controls: { inject: (value: unknown) => ({ '../b': value }) },
          },
          b: { type: 'string' },
          u: { type: 'string' },
          h: { type: 'string', controls: { visible: '@.boom(../a)' } },
        },
      },
      { a: '', u: '' },
      probes(),
      [
        { path: '/a', value: 'x' },
        { path: '/u', value: 'y' },
        { path: '/a', value: 'ok' },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h'])).toEqual([
      visible(true),
      visible(true),
      visible(true),
      visible(true),
    ]);
    const failure = 'flag #/properties/h/controls/visible';
    expect(steps.map(({ failures }) => failures)).toEqual([
      [],
      [failure],
      [failure],
      [],
    ]);
    expect(steps.map(({ flagCalls }) => flagCalls)).toEqual([
      [H],
      [H, H],
      [H],
      [H, []],
    ]);
  });

  it('is called in component order, and an owner calls a fields flag once at its own address (X7)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          a: { type: 'string', controls: { visible: '@.k(1)' } },
          m: { type: 'string', controls: { visible: '@.k(2)' } },
          z: { type: 'string' },
          w: { type: 'string' },
        },
        controls: {
          fields: [
            {
              targets: ['z', 'w'],
              controls: { visible: '@.k(0)', readOnly: true },
            },
          ],
        },
      },
      { a: 'a', m: 'm', z: 'z', w: 'w' },
      probes(),
      [{ kind: 'context', value: probes({ other: 1 }) }],
      ['/z', '/w'],
    );
    expect(steps.map(({ probeCalls }) => probeCalls)).toEqual([
      ['k(2)', 'k(1)', 'k(0)'],
      ['k(2)', 'k(1)', 'k(0)'],
    ]);
    expect(steps[0].flagCalls[0].at(-1)).toBe(
      '/ #/controls/fields/0/controls/visible',
    );
    expect(steps[0].flags).toEqual({
      '/z': { visible: true, readOnly: true, disabled: false },
      '/w': { visible: true, readOnly: true, disabled: false },
    });
  });

  it('is blocked behind an exhausted loop and contributes nothing there (X4, D2)', () => {
    const steps = play(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          u: { type: 'string' },
          x: {
            type: 'number',
            controls: { derived: '../on ? (../y ?? 0) + 1 : 0' },
          },
          y: {
            type: 'number',
            controls: { derived: '../on ? (../x ?? 0) + 1 : 0' },
          },
          h: { type: 'string', controls: { visible: '@.lt(../x)' } },
        },
      },
      { on: false, u: '' },
      probes(),
      [
        { path: '/on', value: true },
        { path: '/u', value: 'a' },
        { path: '/on', value: false },
      ],
      ['/h'],
    );
    expect(steps.map(({ flags }) => flags['/h']?.visible)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    // D140: the failed Solves publish no solution, so the recovery reuses the load's result.
    expect(steps.map(({ probeCalls }) => probeCalls)).toEqual([
      ['lt(0)'],
      [],
      [],
      [],
    ]);
    expect(steps.map(({ budget }) => budget)).toEqual([
      undefined,
      ['/x', '/y'],
      ['/x', '/y'],
      undefined,
    ]);
  });

  it('is blocked when a loop is exhausted at load, and a converging loop calls it once (P4)', () => {
    const [exhausted] = play(
      {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          x: {
            type: 'number',
            controls: { derived: '../on ? (../y ?? 0) + 1 : 0' },
          },
          y: {
            type: 'number',
            controls: { derived: '../on ? (../x ?? 0) + 1 : 0' },
          },
          c: { type: 'string', controls: { visible: '../x === 0' } },
          d: { type: 'string', controls: { readOnly: '../x > 0' } },
          e: { type: 'string', controls: { visible: '@.big(../x)' } },
        },
      },
      { on: true },
      probes(),
      [],
      ['/c', '/d', '/e'],
    );
    expect(exhausted).toEqual({
      flags: { '/c': visible(true), '/d': visible(true), '/e': visible(true) },
      flagCalls: [[]],
      probeCalls: [],
      failures: [],
      budget: ['/x', '/y'],
    });
    const [converging] = play(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '../b + 1' } },
          b: { type: 'number', controls: { derived: '../a + 1' } },
          c: { type: 'string', controls: { visible: '../a === 0' } },
        },
      },
      { a: 0, b: 0 },
      probes(),
      [],
      ['/c'],
    );
    expect(converging.flags).toEqual({ '/c': visible(true) });
    expect(converging.flagCalls).toEqual([
      ['/c #/properties/c/controls/visible'],
    ]);
  });

  it('is never a member of a loop and nothing reads it', () => {
    const template = compileSchema({
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        x: {
          type: 'number',
          controls: { derived: '../on ? (../y ?? 0) + 1 : 0' },
        },
        y: {
          type: 'number',
          controls: { derived: '../on ? (../x ?? 0) + 1 : 0' },
        },
        h: {
          type: 'string',
          controls: { visible: '../x > 0', readOnly: '../h === "a"' },
        },
      },
      controls: {
        fields: [{
          targets: ['x', 'y'],
          // DECISIONS.md: a fields entry reads from its owner. A step above the root has no value.
          controls: { disabled: './y > 0', readOnly: '../y > 0' },
        }],
      },
    });
    let next = 0;
    const root = createSlot(template, () => next++, createLineage([]));
    const fields = listFields(template, root);
    const rules = equations(fields);
    const { edges, graph } = components(rules, fields);
    const flags = [...rules.keys()].filter(
      (index) => rules[index].kind === 'flag',
    );
    expect(flags).toHaveLength(4);
    expect(
      graph
        .filter(({ isLoop }) => isLoop)
        .map(({ members }) => members.map((index) => rules[index].kind)),
    ).toEqual([['derived', 'derived']]);
    for (const flag of flags) {
      expect(graph.find(({ members }) => members.includes(flag))).toMatchObject(
        { members: [flag], isLoop: false },
      );
      expect(edges.some((predecessors) => predecessors.includes(flag))).toBe(
        false,
      );
    }
    expect(
      flags.map((flag) => {
        const rule = rules[flag];
        return [
          rule.kind === 'flag' && rule.schemaPath,
          edges[flag].map(
            (index) => rules[index].kind + ' ' + rules[index].field.path,
          ),
        ];
      }),
    ).toEqual([
      [
        '#/controls/fields/0/controls/disabled',
        ['gate /x', 'gate /y', 'derived /y'],
      ],
      ['#/controls/fields/0/controls/readOnly', ['gate /x', 'gate /y']],
      ['#/properties/h/controls/visible', ['derived /x']],
      ['#/properties/h/controls/readOnly', []],
    ]);
  });
});
