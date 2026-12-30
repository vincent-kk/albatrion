import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { blueprint } from '../processes/compile';
import { countListSteps } from './fixtures/countListSteps';

/**
 * Definitions in levels, each of which brings the next level by two ways or more. A question that climbs these ways is answered
 * once for each declaration or condition (`shared-questions` in the contract of `prepare`): without that its work doubles with
 * every level, and none of these forms would open.
 */
const number = { type: 'number' };
const flag = (name: string) => ({ properties: { [name]: number } });
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
const when = (active: string, piece: object) => ({
  ...piece,
  controls: { active },
});
type Definitions = Record<string, object>;
const listLevels = (levels: number) =>
  Array.from({ length: levels }, (_, level) => level);

/** Every definition brings the next one twice. */
const twice = (
  levels: number,
  bring: (next: object, flag: string) => object,
  last: object = flag('id'),
): Definitions => ({
  ...Object.fromEntries(
    listLevels(levels).map((level) => [
      `D${level}`,
      {
        type: 'object',
        ...flag(`k${level}`),
        ...bring(refer(`D${level + 1}`), `k${level}`),
      },
    ]),
  ),
  [`D${levels}`]: { type: 'object', ...last },
});
/** Two definitions in each level bring both of the next one, so that the ways to one come from several holders. */
const crossed = (
  levels: number,
  bring: (nexts: object[], flag: string) => object,
  last: object = flag('id'),
): Definitions => ({
  ...Object.fromEntries(
    listLevels(levels).flatMap((level) =>
      ['D', 'E'].map((name) => [
        name + level,
        {
          type: 'object',
          ...flag(`k${name}${level}`),
          ...bring(
            [refer(`D${level + 1}`), refer(`E${level + 1}`)],
            `k${name}${level}`,
          ),
        },
      ]),
    ),
  ),
  [`D${levels}`]: { type: 'object', ...last },
  [`E${levels}`]: { type: 'object', ...last },
});
const byConditions = (nexts: object[], name: string) => ({
  allOf: nexts.map((next, at) => when(`./${name} === ${at + 1}`, next)),
});
const byTags = (nexts: object[], name: string) => ({
  controls: { discriminator: name },
  oneOf: nexts.map((next, at) => ({
    ...next,
    properties: { [name]: { const: at + 1 } },
  })),
});
const atRoot = ($defs: Definitions) => ({ ...refer('D0'), $defs });
/** A field that is one input for its whole value. */
const whole = {
  properties: {
    m: { type: 'object', ...flag('id'), options: { terminal: true } },
  },
};

/** Forms that open, with a field to write. */
const FORMS: Record<
  string,
  readonly [create: (levels: number) => object, value: object, path: string]
> = {
  'without a condition': [
    (levels) => atRoot(twice(levels, (next) => ({ allOf: [next, next] }))),
    {},
    '/k0',
  ],
  'as open branches': [
    (levels) => atRoot(twice(levels, (next) => ({ anyOf: [next, next] }))),
    {},
    '/k0',
  ],
  'in an open branch, under a condition as well': [
    (levels) =>
      atRoot(
        twice(levels, (next, name) => ({
          anyOf: [
            { type: 'object', allOf: [when(`./${name} === 1`, next), next] },
            { type: 'object', ...next },
          ],
        })),
      ),
    {},
    '/k0',
  ],
  'crossed, under conditions': [
    (levels) => atRoot(crossed(levels, byConditions)),
    { kD0: 1 },
    '/kD0',
  ],
  'crossed, by tags': [
    (levels) => atRoot(crossed(levels, byTags)),
    { kD0: 1 },
    '/kD0',
  ],
  'crossed, in a row': [
    (levels) => ({
      type: 'object',
      properties: { rows: { type: 'array', items: refer('D0') } },
      $defs: crossed(levels, byConditions),
    }),
    { rows: [{ kD0: 1 }] },
    '/rows/0/kD0',
  ],
  'crossed, back to the first level': [
    (levels) => {
      const last = { properties: { id: number, next: refer('D0') } };
      return atRoot(crossed(levels, byConditions, last));
    },
    { kD0: 1 },
    '/kD0',
  ],
};
/** Schemas whose blueprint alone is asked: the calculation does not take a field that votes for one input yet. */
const VOTES: Record<string, (levels: number) => object> = {
  'under conditions': (levels) =>
    atRoot(
      twice(
        levels,
        (next, name) => byConditions([next, next], name),
        whole,
      ),
    ),
  'by two definitions that exclude each other': (levels) => ({
    type: 'object',
    properties: { k: number, q: number },
    if: { properties: { k: { const: 1 } } },
    then: refer('D0'),
    else: {
      if: { properties: { q: { const: 1 } } },
      then: refer('E0'),
      else: whole,
    },
    $defs: crossed(levels, byConditions, whole),
  }),
};

const METHODS = [
  'includes',
  'indexOf',
  'some',
  'every',
  'find',
  'map',
  'flatMap',
  'filter',
] as const;
/** Above every form of twenty levels here: the one that comes back to its first level takes four and a half million steps. */
const MOST_AT_TWENTY = 10_000_000;
/** Twice as many levels take up to seven times the steps here. Work that doubles with a level takes a million times. */
const MOST_GROWTH = 20;
/** An input that reaches none of the ways looks at next to nothing, whose growth tells nothing. */
const FEWEST_STEPS = 1_000;

/** Expect what is done for forty levels to stay within a power of what is done for twenty; the count throws at the limit. */
const expectNoDoubling = (count: (levels: number, limit: number) => number) => {
  const steps = Math.max(count(20, MOST_AT_TWENTY), FEWEST_STEPS);
  const most = steps * MOST_GROWTH;
  expect(count(40, most)).toBeLessThan(most);
};

it.each(Object.entries(FORMS))(
  'opens and writes definitions that bring the next level twice: %s',
  (_name, [create, value, path]) => {
    const open = (levels: number) =>
      nodeFromJSONSchema({
        jsonSchema: create(levels) as AuthoredSchema,
        defaultValue: value as never,
      });
    expectNoDoubling((levels, limit) =>
      countListSteps(() => void open(levels), METHODS, limit),
    );
    expectNoDoubling((levels, limit) => {
      const field = open(levels).find(path)!;
      return countListSteps(
        () => field.setValue(2 as never),
        METHODS,
        limit,
      );
    });
  },
);

it.each(Object.entries(VOTES))(
  'reads the strategy of a field that levels of definitions bring: %s',
  (_name, create) => {
    expectNoDoubling((levels, limit) =>
      countListSteps(
        () =>
          void blueprint(create(levels) as Parameters<typeof blueprint>[0]),
        METHODS,
        limit,
      ),
    );
  },
);

it('walks the ways once for all rows that get the same answers', () => {
  const D = (at: number) => ({
    type: 'object',
    properties: { x: { ...number, default: at }, [`y${at}`]: number },
  });
  const rows = 300;
  /** Count the steps of one input for a row. */
  const count = (ways: number) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          k: number,
          rows: {
            type: 'array',
            items: {
              type: 'object',
              allOf: listLevels(ways).map((at) =>
                when(`/k !== ${at}`, refer(`D${at % 2}`)),
              ),
            },
          },
        },
        $defs: { D0: D(0), D1: D(1) },
      } as AuthoredSchema,
      defaultValue: { k: 0, rows: Array.from({ length: rows }, () => ({})) },
    });
    const write = (value: number) => () =>
      root.find('/k')!.setValue(value as never);
    write(1)();
    write(0)();
    return countListSteps(write(1), METHODS) / rows;
  };
  // A row looks at each condition about seven times. A walk of its own takes 36 steps for each.
  expect((count(24) - count(4)) / 20).toBeLessThan(15);
});

it('forgets nothing within an input that needs more answers than are kept between inputs', () => {
  const D = (at: number) => ({
    type: 'object',
    properties: { x: { ...number, default: at } },
  });
  const flags = listLevels(8);
  const rows = 256;
  /** Count the steps of one input for a row, where the flags of the rows make so many combinations. */
  const count = (combinations: number) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          k: number,
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: Object.fromEntries(
                flags.map((flag) => [`g${flag}`, number]),
              ),
              allOf: [
                ...flags.map((flag) =>
                  when(`./g${flag} === 1`, refer(`D${flag % 2}`)),
                ),
                when('/k === 1', refer('D0')),
              ],
            },
          },
        },
        $defs: { D0: D(0), D1: D(1) },
      } as AuthoredSchema,
      defaultValue: {
        k: 0,
        rows: Array.from({ length: rows }, (_, row) =>
          Object.fromEntries(
            flags.map((flag) => [
              `g${flag}`,
              ((row % combinations) >> flag) & 1,
            ]),
          ),
        ),
      },
    });
    const write = (value: number) => () =>
      root.find('/k')!.setValue(value as never);
    for (const value of [1, 0, 1, 0]) write(value)();
    return countListSteps(write(1), METHODS) / rows;
  };
  // The answers of the last two inputs are there, however many they are.
  expect(count(256) / count(16)).toBeLessThan(1.2);
});
