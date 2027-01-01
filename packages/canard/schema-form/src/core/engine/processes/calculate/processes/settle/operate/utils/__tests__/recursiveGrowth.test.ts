import { describe, expect, it, vi } from 'vitest';

import { isPlacedStanding } from '../../../../../structures/state/utils/selections/isPlacedStanding';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import { NUMBER, run } from './fixtures/drawnInputs';

// What is counted, with a limit that small forms reach. `recursiveGrowth.workload.test.ts` meets the real one.
vi.mock('../../../constants/structureLimit', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  RECURSION_GROWTH_START: 100,
  RECURSION_GROWTH_LIMIT: 1_000,
}));

type Schema = Record<string, unknown>;

const again = { $ref: '#/$defs/A' };
const lists = { type: 'array', items: again };
const whileOn = { controls: { active: '/on === 1' } };
const ROWS = Array.from({ length: 300 }, () => ({ v: 1 }));

/** Load a form while `on` is 0, write to it, and tell how the write ends and how many fields show. */
const open = (
  properties: Schema,
  definition: Schema,
  value: Schema,
  more: Schema = {},
  [name, written]: readonly [string | undefined, unknown] = ['on', 1],
) => {
  const engine = createEngineState(
    compileForm({
      type: 'object',
      properties: { on: NUMBER, ...properties },
      $defs: { A: { type: 'object', properties: definition } },
      ...more,
    } as Parameters<typeof compileForm>[0]),
  );
  expect(
    run(engine, { kind: 'load', scope: 'mount', value: { on: 0, ...value } }),
  ).toMatchObject({ kind: 'settled', reports: [] });
  const { reports } = run(engine, {
    kind: 'write',
    target: { segments: name === undefined ? [] : [name] },
    origin: 'call',
    mode: 'replace',
    value: written,
  }) as { reports: readonly object[] };
  return { reports, fields: engine.state!.liveCount };
};

/** A value with two lists of one row on each of its levels: 2^(depth + 1) - 1 objects. */
const tree = (depth: number): Schema => {
  const rows = () => (depth === 0 ? [] : [tree(depth - 1)]);
  return { l: rows(), m: rows() };
};

describe('counts nothing', () => {
  it('that a value makes, on whatever level', () => {
    expect(
      open({ r: { ...again, ...whileOn } }, { l: lists, m: lists }, { r: tree(8) }),
    ).toEqual({ reports: [], fields: 2 + 511 * 3 });
  });

  it('that a value makes where the same input opens the place for it', () => {
    const fields = (depth: number): Schema =>
      depth === 0
        ? { v: 0 }
        : { v: 1, l: fields(depth - 1), m: fields(depth - 1) };
    const next = { ...again, controls: { active: '../v === 1' } };
    expect(
      open(
        { r: { ...again, ...whileOn } },
        { v: NUMBER, l: next, m: next },
        {},
        {},
        [undefined, { on: 1, r: fields(8) }],
      ),
    ).toEqual({ reports: [], fields: 2 + 511 * 2 });
  });

  it.each<[string, Schema, readonly [string, unknown] | undefined]>([
    ['loaded', { rows: ROWS }, undefined],
    ['written', { rows: ROWS.slice(0, 50) }, ['rows', ROWS]],
  ])('that a row of a %s value opens on the first level below it', (_, value, written) => {
    const active = written ? '../v === 1' : '../v === 1 && /on === 1';
    expect(
      open(
        { rows: lists },
        { v: NUMBER, rows: lists, l: { ...again, controls: { active } } },
        value,
        {},
        written,
      ),
    ).toEqual({ reports: [], fields: 3 + ROWS.length * 6 });
  });

  it('that was made before and shows again for a step', () => {
    expect(
      open({}, { l: lists, m: lists }, { r: tree(8) }, {
        allOf: [{ ...whileOn, properties: { r: again } }],
      }),
    ).toEqual({ reports: [], fields: 5 });
  });
});

describe('ends an input whose recursion goes on without a value', () => {
  const twice = (place: Schema) => ({ l: place, m: place });
  const inject = (value: unknown) =>
    value === undefined ? undefined : { '../l': [{ go: 1 }], '../m': [{ go: 1 }] };
  it.each<[string, Schema]>([
    ['through its fields', twice(again)],
    ['through a default row', twice({ ...lists, default: [{}] })],
    [
      'through a default with rows of its own',
      twice({ ...lists, default: [{ l: [{}], m: [{}] }] }),
    ],
    [
      'through rows that a handler gives',
      { go: { ...NUMBER, controls: { inject } }, ...twice(lists) },
    ],
  ])('%s', (_, definition) => {
    const { reports, fields } = open(
      { r: { ...again, ...whileOn } },
      definition,
      { r: { go: 1 } },
    );
    expect(reports).toMatchObject([{ kind: 'budget', cause: 'structureLimit' }]);
    expect(fields).toBe(2);
  });
});

/**
 * `A` comes back by a piece of its own and by the field of `B`, which brings `A` as well and holds itself. Each level is told by the
 * one above where the declarations stand that both bring.
 */
const byTwoWays: Schema = {
  A: {
    type: ['object', 'null'],
    allOf: [
      { properties: { v: NUMBER, next: { ...again, controls: { active: '../v === 1' } } } },
      { properties: { next: { anyOf: [{ $ref: '#/$defs/B', controls: { active: '/on === 1' } }] } } },
    ],
  },
  B: {
    allOf: [
      { properties: { next: { anyOf: [{ $ref: '#/$defs/B' }] } } },
      { properties: { next: again } },
      again,
    ],
  },
};

it('tells a level where its declarations stand in ranks that do not grow with its depth', () => {
  const measure = (depth: number): number => {
    let r: Schema | null = null;
    for (let level = 0; level < depth; level++) r = { v: 1, next: r };
    const engine = createEngineState(
      compileForm({
        type: 'object',
        properties: { on: NUMBER, r: again },
        $defs: byTwoWays,
      } as Parameters<typeof compileForm>[0]),
    );
    const loaded = run(engine, { kind: 'load', scope: 'mount', value: { on: 1, r } });
    expect(loaded).toMatchObject({ kind: 'settled', reports: [] });
    expect(engine.state!.liveCount).toBeGreaterThan(depth);
    const lengths = engine.state!.solved.flatMap((held) =>
      isPlacedStanding(held) ? [held.first.rank.length, held.last.rank.length] : [],
    );
    expect(lengths.length).toBeGreaterThan(depth);
    return Math.max(...lengths);
  };
  expect(measure(40)).toBe(measure(10));
});
