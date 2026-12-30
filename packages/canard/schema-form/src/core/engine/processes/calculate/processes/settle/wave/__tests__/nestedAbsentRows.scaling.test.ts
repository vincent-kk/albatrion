import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const work = vi.hoisted(() => ({ numbers: 0, places: 0 }));
vi.mock('../../../../../../foundations/utils/compute/compareNumberLists', async (load) => {
  const actual = await load<typeof import('../../../../../../foundations/utils/compute/compareNumberLists')>();
  return {
    ...actual,
    compareNumberLists: (...given: Parameters<typeof actual.compareNumberLists>) => {
      work.numbers += Math.min(given[0].length, given[1].length);
      return actual.compareNumberLists(...given);
    },
  };
});
vi.mock('../../../prepare/utils/compileGraph/utils/bindAbsentRows/readOwnPlace', async (load) => {
  const { readOwnPlace } = await load<typeof import('../../../prepare/utils/compileGraph/utils/bindAbsentRows/readOwnPlace')>();
  return {
    readOwnPlace: (...given: Parameters<typeof readOwnPlace>) => {
      work.places++;
      return readOwnPlace(...given);
    },
  };
});

type Level = (level: number) => object;
const number = { type: 'number' };
const D = { $ref: '#/$defs/D' };
const when = (active: string, piece: object = {}) => ({ ...piece, controls: { active } });

/** Open lists inside each other, one row in each, whose rows declare `v` as a test says for their level. */
function open(levels: number, declare: Level) {
  const nest = (level: number): object => ({
    type: 'object',
    properties: {
      v: declare(level),
      ...(level < levels && { next: { type: 'array', items: nest(level + 1) } }),
    },
  });
  const fill = (level: number): object => ({ v: 1, ...(level < levels && { next: [fill(level + 1)] }) });
  const roots = Array.from({ length: levels + 1 }, (_, at) => [`r${at}`, number]);
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number, ...Object.fromEntries(roots), p: nest(0) },
      $defs: { D: number },
    } as unknown as AuthoredSchema,
    defaultValue: { on: 0, p: fill(0) } as never,
  });
}

const SIZES = [4, 8, 16, 32];

/** Expect the work to grow with the square of the depth: every list tells what each missing row below it would show. */
const expectSquare = (counts: readonly number[]): void => {
  expect(counts[0]).toBeGreaterThan(0);
  counts.slice(1).forEach((count, at) => expect(count / counts[at]).toBeLessThan(4.6));
};

it.each<[string, Level]>([
  ['one way under a condition', () => when('/on === 1', D)],
  ['two ways, one of them under a condition', () => ({ allOf: [D, when('/on === 1', D)] })],
])('compares ranks as long as a template when a condition of nested lists turns: %s', (_, declare) => {
  expectSquare(
    SIZES.map((levels) => {
      const root = open(levels, declare);
      work.numbers = 0;
      root.find('/on')!.setValue(1 as never);
      expect(root.find('/p/next/0/v')).toBeTruthy();
      return work.numbers;
    }),
  );
});

it.each<[string, Level]>([
  ['the same field', () => when('/on === 1', number)],
  ['another field for each level', (level) => when(`/r${level} === 1`, number)],
  ['a field by its distance', (level) => when(`${'../'.repeat(2 * level + 2)}on === 1`, number)],
])('reads what lies outside of nested missing rows without a climb through each of them: %s', (_, declare) => {
  expectSquare(
    SIZES.map((levels) => {
      work.places = 0;
      open(levels, declare);
      return work.places;
    }),
  );
});
