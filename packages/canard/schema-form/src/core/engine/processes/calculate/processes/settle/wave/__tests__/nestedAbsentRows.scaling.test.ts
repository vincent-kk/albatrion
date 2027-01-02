import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const work = vi.hoisted(() => ({ numbers: 0, places: 0, walks: 0, left: 0 }));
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

vi.mock('../../../prepare/utils/compileGraph/utils/openTemplate', async (load) => {
  const { openTemplate } = await load<typeof import('../../../prepare/utils/compileGraph/utils/openTemplate')>();
  return {
    openTemplate: (...given: Parameters<typeof openTemplate>) => {
      const opened = openTemplate(...given);
      const { parentOccurrence } = opened.template;
      Object.defineProperty(opened.template, 'parentOccurrence', {
        get: () => {
          work.left++;
          return parentOccurrence;
        },
      });
      return opened;
    },
  };
});
vi.mock('../../../../structures/state/utils/selections/walkSlot', async (load) => {
  const { walkSlot } = await load<typeof import('../../../../structures/state/utils/selections/walkSlot')>();
  return {
    walkSlot: (...given: Parameters<typeof walkSlot>) => {
      work.walks++;
      return walkSlot(...given);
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

/** Expect the work to grow at most by a factor each time the depth doubles. */
const expectGrowth = (counts: readonly number[], factor: number): void => {
  expect(counts[0]).toBeGreaterThan(0);
  counts.slice(1).forEach((count, at) => expect(count / counts[at]).toBeLessThan(factor));
};

const FORMS: [string, Level][] = [
  ['one way under a condition', () => when('/on === 1', D)],
  ['two ways, one of them under a condition', () => ({ allOf: [D, when('/on === 1', D)] })],
];

/** Count the walks since the opening, which learns some answers of the turn already, and the numbers compared by the turn alone. */
const openAndTurn = (levels: number, declare: Level): void => {
  work.walks = 0;
  const root = open(levels, declare);
  work.numbers = 0;
  root.find('/on')!.setValue(1 as never);
  expect(root.find('/p/next/0/v')).toBeTruthy();
};

it.each(FORMS)('walks once for all lists around a missing row when a condition turns: %s', (_, declare) => {
  expectGrowth(
    SIZES.map((levels) => {
      openAndTurn(levels, declare);
      return work.walks;
    }),
    2.4,
  );
});

it.each(FORMS)('compares ranks as long as a template when a condition of nested lists turns: %s', (_, declare) => {
  expectGrowth(
    SIZES.map((levels) => {
      openAndTurn(levels, declare);
      return work.numbers;
    }),
    2.4,
  );
});

it.each<[string, Level]>([
  ['the same field', () => when('/on === 1', number)],
  ['another field for each level', (level) => when(`/r${level} === 1`, number)],
  ['a field by its distance', (level) => when(`${'../'.repeat(2 * level + 2)}on === 1`, number)],
])('reads what lies outside of nested missing rows without a climb through each of them: %s', (_, declare) => {
  // Every list tells what each missing row below it would show.
  expectGrowth(
    SIZES.map((levels) => {
      work.places = 0;
      open(levels, declare);
      return work.places;
    }),
    4.6,
  );
});

it('climbs out of each template once for a distance, however many lists around ask', () => {
  // Every template tells the compiler where it stands each time a climb leaves it.
  expectGrowth(
    SIZES.map((levels) => {
      work.left = 0;
      open(levels, (level) => when(`${'../'.repeat(2 * level + 2)}r${level} === 1`, number));
      return work.left;
    }),
    4.1,
  );
});
