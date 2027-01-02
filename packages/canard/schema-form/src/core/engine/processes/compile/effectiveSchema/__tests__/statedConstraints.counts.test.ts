import { expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../../../../structures/blueprint';
import { blueprint } from '../../compile';
import { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';

const joined = vi.hoisted(() => ({ bounds: [] as unknown[] }));
vi.mock('@/schema-form/helpers/schemaIntersection', async (load) => {
  const actual = await load<typeof import('@/schema-form/helpers/schemaIntersection')>();
  return {
    ...actual,
    intersectMinimum: (...given: Parameters<typeof actual.intersectMinimum>) => {
      joined.bounds.push(given[1]);
      return actual.intersectMinimum(...given);
    },
  };
});

/** Merge a field of so many pieces, of which the last two state a range. */
const merge = (pieces: number) => {
  joined.bounds = [];
  const plain = Array.from({ length: pieces }, (_, at) => ({ title: `t${at}` }));
  const stated = [{ minimum: 1 }, { minimum: 3, maximum: 9 }];
  const { nodes } = blueprint({
    type: 'object',
    properties: { x: { type: 'number', allOf: [...plain, ...stated] } },
  } as BlueprintSchema);
  const field = nodes.find(({ path }) => path === '/x')!;
  return { bounds: joined.bounds, field };
};

it('joins the ranges that pieces state, however many pieces state none', () => {
  for (const pieces of [2, 8, 32]) {
    const { bounds, field } = merge(pieces);
    expect(bounds).toEqual([1, 3]);
    expect(mergeEffectiveSchema(field, []).schema).toMatchObject({ minimum: 3, maximum: 9 });
  }
});
