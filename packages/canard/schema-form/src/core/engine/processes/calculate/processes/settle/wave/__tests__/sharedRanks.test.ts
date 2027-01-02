import { beforeEach, describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const walks = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../../../structures/state/utils/selections/walkSlot', async (load) => {
  const actual = await load<typeof import('../../../../structures/state/utils/selections/walkSlot')>();
  return {
    ...actual,
    walkSlot: (...given: Parameters<typeof actual.walkSlot>) => {
      walks.count++;
      return actual.walkSlot(...given);
    },
  };
});
beforeEach(() => {
  walks.count = 0;
});

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
/** A field that writes a number to a field beside or around it, once it has a value. */
const writes = (target: string, value: number) => ({
  ...number,
  default: 0,
  controls: { inject: () => ({ [target]: value }) },
});
const open = (schema: object, value: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: schema as unknown as AuthoredSchema,
    defaultValue: value as never,
  });

describe('rows of one list that write in one wave', () => {
  // The last one that writes wins: `B`, or `D` where the condition brings it again behind `B`.
  const list = {
    type: 'array',
    items: {
      type: 'object',
      allOf: [refer('D'), refer('B'), { ...refer('D'), controls: { active: './again === 1' } }],
    },
    $defs: {
      D: { properties: { d: writes('../out', 1) } },
      B: { properties: { b: writes('../out', 2), again: number, out: number } },
    },
  };
  const readOut = (rows: readonly object[]) =>
    (open(list, rows).value as { out: number }[]).map(({ out }) => out);

  it('stand each by its own conditions', () => {
    expect(readOut([{ again: 0 }, { again: 1 }, { again: 0 }])).toEqual([2, 1, 2]);
  });

  it('walk the ways to their declarations once for all that have the same answers', () => {
    const countWalks = (rows: number): number => {
      walks.count = 0;
      expect(readOut(Array.from({ length: rows }, () => ({ again: 1 })))).toEqual(Array(rows).fill(1));
      return walks.count;
    };
    const few = countWalks(64);
    // Zero would tell that the walk has another name now and nothing was counted.
    expect(few).toBeGreaterThan(0);
    expect(countWalks(256)).toBe(few);
  });
});

// Both `R` and `S` bring `D`, which stands where the later of them does. The condition of the outer row puts `R` behind `S`, and the
// inner rows have no condition that tells. Whichever row is asked first, one of the other kind must not get its answer.
it.each([[[0, 1, 0]], [[1, 0, 1]]])('tells rows apart whose declarations the row around puts in another order: %j', (turns) => {
  const rowsOf = (name: string) => ({ properties: { inner: { type: 'array', items: refer(name) } } });
  const shared = { ...refer('D'), controls: { active: './closed !== 1' } };
  const root = open(
    {
      type: 'array',
      items: {
        type: 'object',
        properties: { turned: number },
        allOf: [rowsOf('R'), rowsOf('S'), { ...rowsOf('R'), controls: { active: './turned === 1' } }],
      },
      $defs: {
        R: { type: 'object', properties: { p: { allOf: [shared] } } },
        S: { type: 'object', properties: { out: number, p: { allOf: [shared, refer('B')] } } },
        D: { type: 'object', properties: { d: writes('../../out', 1) } },
        B: { properties: { b: writes('../../out', 2), closed: number } },
      },
    },
    turns.map((turned) => ({ turned, inner: [{ p: {} }, { p: {} }] })),
  );
  const outs = (root.value as { inner: { out: number }[] }[]).map(({ inner }) => inner.map(({ out }) => out));
  expect(outs).toEqual(turns.map((turned) => (turned ? [1, 1] : [2, 2])));
});
