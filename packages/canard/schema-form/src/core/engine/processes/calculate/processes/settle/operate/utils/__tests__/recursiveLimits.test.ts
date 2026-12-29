import { isDeepStrictEqual } from 'node:util';
import { expect, it } from 'vitest';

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
  for (let i = 0; i < length; i++) result = { next: result };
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

const settled = { kind: 'settled', reports: [] };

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
