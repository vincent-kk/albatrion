import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';

import {
  captureForm,
  listFormDifferences,
} from '../../../../../__tests__/fixtures/captureForm';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import { NUMBER, run } from './fixtures/drawnInputs';

const ref = { $ref: '#/$defs/N' };
const gate = { controls: { active: '/on === 1' } };
const nullable = { type: ['object', 'null'], properties: { next: ref } };
const open = (node: object, top: unknown, on = 0, fragment = false) => {
  const schema = {
    type: 'object',
    properties: fragment
      ? { on: NUMBER }
      : { on: NUMBER, top: ref, extra: { ...NUMBER, ...gate } },
    allOf: fragment
      ? [{ controls: { active: './on === 1' }, properties: { top: ref } }]
      : undefined,
    $defs: { N: node },
  };
  const engine = createEngineState(
    compileForm(schema as Parameters<typeof compileForm>[0]),
  );
  const result = run(engine, {
    kind: 'load',
    scope: 'mount',
    value: { on, top },
  });
  return { engine, result };
};
const write = (
  engine: ReturnType<typeof createEngineState>,
  name: string,
  value: unknown,
) =>
  run(engine, {
    kind: 'write',
    target: { segments: [name] },
    origin: 'call',
    mode: 'replace',
    value,
  });
const chain = (length: number) => {
  let result: object | null = null;
  for (let level = 0; level < length; level++) result = { next: result };
  return result;
};
const limit = { reports: [{ kind: 'budget', cause: 'structureLimit' }] };

it.each([511, 512])('admits a caller null at depth %i', (depth) => {
  const { engine, result } = open(nullable, chain(depth - 1));
  expect(result).toMatchObject({ kind: 'settled', reports: [] });
  expect(engine.state!.liveCount).toBe(depth + 2);
});

it('leaves no mount at depth 513 and undoes a replacement that reaches it', () => {
  const deep = chain(512);
  const rejected = open(nullable, deep);
  expect(rejected.result).toMatchObject(limit);
  expect(rejected.engine.state).toBeUndefined();
  const { engine } = open(nullable, chain(2));
  const before = captureForm(engine);
  expect(write(engine, 'top', deep)).toMatchObject(limit);
  expect(listFormDifferences(engine, before, isDeepStrictEqual)).toEqual([]);
  expect(write(engine, 'top', chain(3))).toMatchObject({
    kind: 'settled',
    reports: [],
  });
  expect(engine.state!.liveCount).toBe(6);
});

it('keeps raw data outside a closed fragment and checks depth when it opens', () => {
  const top = chain(512);
  const { engine, result } = open(nullable, top, 0, true);
  expect(result).toMatchObject({ kind: 'settled', reports: [] });
  expect(engine.state!.liveCount).toBe(2);
  const before = captureForm(engine);
  expect(write(engine, 'on', 1)).toMatchObject(limit);
  expect(listFormDifferences(engine, before, isDeepStrictEqual)).toEqual([]);
  expect(open(nullable, top, 1, true).result).toMatchObject(limit);
});

it.each([
  ['its own condition', { properties: { next: { ...ref, ...gate } } }],
  ['a fragment', { allOf: [{ ...gate, properties: { next: ref } }] }],
])(
  'keeps the data below a level that %s closes, however deep, and checks depth when it opens',
  (_, next) => {
    const closing = { type: ['object', 'null'], ...next };
    const settled = { kind: 'settled', reports: [] };
    const deep = chain(700);
    const { engine, result } = open(closing, deep);
    expect(result).toMatchObject(settled);
    expect(write(engine, 'top', chain(2))).toMatchObject(settled);
    expect(write(engine, 'top', deep)).toMatchObject(settled);
    expect(engine.state!.liveCount).toBe(3);
    const before = captureForm(engine);
    expect(write(engine, 'on', 1)).toMatchObject(limit);
    expect(listFormDifferences(engine, before, isDeepStrictEqual)).toEqual([]);
    expect(open(closing, chain(511), 1).result).toMatchObject(settled);
    expect(open(closing, chain(512), 1).result).toMatchObject(limit);
  },
);

const settled = { kind: 'settled', reports: [] };
/** A level shows the next one while its own `v` is 1 and the form says so. */
const ownGate = { active: '../v === 1 && /on === 1' };
const level = (properties: object, more: object = {}) => ({
  type: ['object', 'null'],
  properties: { v: NUMBER, ...properties },
  ...more,
});
const single = { N: level({ next: { ...ref, controls: ownGate } }) };
const box = { type: 'object', properties: { deep: { type: 'object', properties: { w: NUMBER } } } };
/** `length` levels, the first of them at depth 1, and what stands below the last one. */
const levels = (length: number, end: object | null = null) => {
  let result = end;
  for (let level = 0; level < length; level++) result = { v: 1, next: result };
  return result;
};
/** Open levels at `top`. A handler of `go` gives other ones. */
const openLevels = ($defs: object, on: number, top: unknown, given?: unknown) => {
  const inject = (value: unknown) => (value === 1 ? { '../top': given } : undefined);
  const engine = createEngineState(
    compileForm({
      type: 'object',
      properties: { on: NUMBER, go: { ...NUMBER, controls: { inject } }, top: ref },
      $defs,
    } as Parameters<typeof compileForm>[0]),
  );
  const result = run(engine, { kind: 'load', scope: 'mount', value: { on, top } });
  const show = () => ({ count: engine.state!.liveCount, output: engine.readings.get(0)!.output });
  return { engine, result, show };
};

/**
 * The fields below a null that appears show for one step, as everywhere, and do not count from the root. The most levels
 * follow from the depth of the null, or of the last field below the object beside it.
 */
describe.each<[string, number, object]>([
  ['its own condition', 511, single],
  ['its own condition, beside objects that end deeper', 509, { N: level({ box, ...single.N.properties }) }],
  [
    'its own condition, with two definitions in turn',
    511,
    {
      N: level({ next: { $ref: '#/$defs/M', controls: ownGate } }),
      M: level({ next: { ...ref, controls: ownGate }, w: NUMBER }),
    },
  ],
])('a recursion that ends in a null at the depth limit, closed by %s', (_, most, $defs) => {
  it('opens again, and for the first time, as it is loaded open', () => {
    const { engine, result, show } = openLevels($defs, 1, levels(most));
    expect(result).toMatchObject(settled);
    const loaded = show();
    for (const on of [0, 1]) expect(write(engine, 'on', on)).toMatchObject(settled);
    expect(show()).toEqual(loaded);
    const closed = openLevels($defs, 0, levels(most));
    expect(write(closed.engine, 'on', 1)).toMatchObject(settled);
    expect(closed.show()).toEqual(loaded);
  });

  it('opens where a handler gives it', () => {
    const { engine, show } = openLevels($defs, 1, null, levels(most));
    expect(write(engine, 'go', 1)).toMatchObject(settled);
    const { count, output } = openLevels($defs, 1, levels(most)).show();
    expect(show()).toEqual({ count, output: { ...(output as object), go: 1 } });
  });

  it('does not open with one level more', () => {
    const deep = levels(most + 1);
    expect(openLevels($defs, 1, deep).result).toMatchObject(limit);
    const { engine } = openLevels($defs, 0, deep);
    const before = captureForm(engine);
    expect(write(engine, 'on', 1)).toMatchObject(limit);
    expect(listFormDifferences(engine, before, isDeepStrictEqual)).toEqual([]);
    expect(write(openLevels($defs, 1, null, deep).engine, 'go', 1)).toMatchObject(limit);
  });
});

it('opens a fragment again that ends in a null at the depth limit', () => {
  const piece = { controls: { active: './v === 1 && /on === 1' }, properties: { next: ref } };
  const { engine, show } = openLevels({ N: level({}, { allOf: [piece] }) }, 1, levels(511));
  const loaded = show();
  for (const on of [0, 1]) expect(write(engine, 'on', on)).toMatchObject(settled);
  expect(show()).toEqual(loaded);
});

it.each<[string, unknown, object]>([
  ['a null', null, settled],
  ['a text', 'text', settled],
  ['a list', [1], settled],
  ['an object, whose field lies one level deeper,', { w: 1 }, limit],
])('takes %s that a handler gives a field it opens at the depth limit', (_, given, result) => {
  const box = { properties: { w: NUMBER }, controls: { active: '../v === 2' } };
  const $defs = { N: level({ next: { ...ref, controls: ownGate }, box }) };
  // The last of 511 levels stands at depth 511, its box at 512.
  const filled = levels(510, { v: 2, box: given });
  const { engine, show } = openLevels($defs, 1, levels(510, { v: 0 }), filled);
  expect(write(engine, 'go', 1)).toMatchObject(result);
  if (result === limit) return;
  const { count, output } = openLevels($defs, 1, filled).show();
  expect(show()).toEqual({ count, output: { ...(output as object), go: 1 } });
});

it.each([
  [510, settled],
  [511, limit],
])('counts the level an input puts in the place of a closed null below %i levels', (length, result) => {
  const { engine } = openLevels(single, 1, levels(length));
  const writeTop = (path: string[], value: unknown) =>
    run(engine, {
      kind: 'write',
      target: { segments: ['top', ...path] },
      origin: 'call',
      mode: 'replace',
      value,
    });
  expect(writeTop(['v'], 0)).toMatchObject(settled);
  const before = captureForm(engine);
  expect(writeTop([], levels(length, { v: 3 }))).toMatchObject(result);
  if (result === limit)
    expect(listFormDifferences(engine, before, isDeepStrictEqual)).toEqual([]);
});

it.each([2, 511])(
  'finds no end below a null that opens again after %i levels where the condition reads the form alone',
  (length) => {
    const { engine, result } = openLevels(
      { N: level({ next: { ...ref, ...gate } }) },
      1,
      levels(length),
    );
    expect(result).toMatchObject(settled);
    expect(write(engine, 'on', 0)).toMatchObject(settled);
    expect(write(engine, 'on', 1)).toMatchObject(limit);
  },
);

it('stops eager installation below the last permitted field without cutting the source', () => {
  const top = chain(700);
  const { engine, result } = open(nullable, top, 0, true);
  expect(result).toMatchObject({ kind: 'settled', reports: [] });
  const state = engine.state!;
  expect(Math.max(...state.depth)).toBeLessThanOrEqual(513);
  expect(isDeepStrictEqual(state.stored[state.slot[0]], { top })).toBe(true);
});

it('lets a closed gate end recursion and restores that closure after a failed opening', () => {
  const unbounded = {
    type: 'object',
    properties: { next: { ...ref, ...gate } },
  };
  const { engine } = open(unbounded, {});
  expect(engine.state!.liveCount).toBe(3);
  const before = captureForm(engine);
  expect(write(engine, 'on', 1)).toMatchObject(limit);
  expect(listFormDifferences(engine, before, isDeepStrictEqual)).toEqual([]);
  expect(write(engine, 'on', 2)).toMatchObject({
    kind: 'settled',
    reports: [],
  });
  expect(engine.state!.liveCount).toBe(3);
  expect(open(unbounded, {}, 1).result).toMatchObject(limit);
});

it('continues past a missing value even when the default is null', () => {
  expect(open({ ...nullable, default: null }, {}).result).toMatchObject(limit);
});

it('admits the millionth live field and rolls back the next one', () => {
  const { engine } = open(nullable, null);
  engine.state!.liveCount = 999_999;
  expect(write(engine, 'on', 1)).toMatchObject({
    kind: 'settled',
    reports: [],
  });
  expect(engine.state!.liveCount).toBe(1_000_000);
  expect(write(engine, 'top', chain(1))).toMatchObject(limit);
  expect(engine.state!.liveCount).toBe(1_000_000);
  expect(write(engine, 'on', 0)).toMatchObject({
    kind: 'settled',
    reports: [],
  });
  expect(engine.state!.liveCount).toBe(999_999);
});

/** A number below as many objects as the depth says, the first of them at depth 1. */
const nest = (depth: number): { schema: object; value: unknown } => {
  let schema: object = NUMBER;
  let value: unknown = 1;
  for (let level = 1; level < depth; level++) {
    schema = { type: 'object', properties: { a: schema } };
    value = { a: value };
  }
  return { schema, value };
};
const load = (properties: object, $defs: object, value: object) =>
  run(
    createEngineState(
      compileForm({ type: 'object', properties, $defs } as Parameters<
        typeof compileForm
      >[0]),
    ),
    { kind: 'load', scope: 'mount', value } as never,
  );
const rowsOf = (more: object = {}) => ({
  N: { type: 'object', properties: { ...more, rows: { type: 'array', items: ref } } },
});

it('admits a field of any depth that does not repeat, also beside a recursion', () => {
  const { schema, value } = nest(600);
  expect(load({ a: schema }, {}, { a: value })).toMatchObject(settled);
  expect(
    load({ a: schema, rows: rowsOf().N.properties.rows }, rowsOf(), {
      a: value,
      rows: [{ rows: [] }],
    }),
  ).toMatchObject(settled);
  expect(
    load({ a: schema, top: ref }, { N: nullable }, { a: value, top: null }),
  ).toMatchObject(settled);
});

it.each([
  [510, settled],
  [511, limit],
])('counts the depth of a field %i levels below a row that repeats from the root', (depth, result) => {
  const { schema, value } = nest(depth);
  // The row stands two levels below the root.
  expect(
    load({ rows: rowsOf().N.properties.rows }, rowsOf({ a: schema }), {
      rows: [{ a: value }],
    }),
  ).toMatchObject(result);
});

/** A list that a recursion holds and a finite place as well: `deep` nests objects down to it, and `R` repeats beside it. */
describe('a list that a recursion shares with a finite place', () => {
  const list = { type: 'array', items: NUMBER };
  /** Load numbers below `depth` finite objects and in the row below `levels` rows of the recursion. */
  const openShared = (depth: number, levels: number, isShared: boolean) => {
    let deep: object = { $ref: '#/$defs/L' };
    let value: object = [7];
    for (let level = 0; level < depth; level++) {
      deep = { type: 'object', properties: { n: deep } };
      value = { n: value };
    }
    let rows: object[] = [{ list: [7] }];
    for (let level = 0; level < levels; level++) rows = [{ kids: rows }];
    const engine = createEngineState(
      compileForm({
        type: 'object',
        properties: {
          deep,
          rows: { type: 'array', items: { $ref: '#/$defs/R' } },
        },
        $defs: {
          L: list,
          R: {
            type: 'object',
            properties: {
              list: isShared ? { $ref: '#/$defs/L' } : { ...list, title: 'its own' },
              kids: { type: 'array', items: { $ref: '#/$defs/R' } },
            },
          },
        },
      } as Parameters<typeof compileForm>[0]),
    );
    const result = run(engine, { kind: 'load', scope: 'mount', value: { deep: value, rows } });
    return { engine, result, value };
  };

  it.each([510, 511, 530])('opens the finite place %i objects deep, and again after it was empty', (depth) => {
    for (const isShared of [true, false]) {
      const { engine, result, value } = openShared(depth, 0, isShared);
      expect(result).toMatchObject(settled);
      const { liveCount } = engine.state!;
      expect(write(engine, 'deep', {})).toMatchObject(settled);
      expect(engine.state!.liveCount).toBe(liveCount - 1);
      expect(write(engine, 'deep', value)).toMatchObject(settled);
      expect(engine.state!.liveCount).toBe(liveCount);
    }
  });

  // The rows of `rows` lie at depth 2, each level below adds 2, and the number in the list lies 2 below its row.
  it.each([
    [254, settled],
    [255, limit],
  ])('bounds the recursion with %i levels below the first', (levels, outcome) => {
    for (const isShared of [true, false])
      expect(openShared(3, levels, isShared).result).toMatchObject(outcome);
  });
});
