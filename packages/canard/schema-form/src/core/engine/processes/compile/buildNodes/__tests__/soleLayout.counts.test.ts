import { expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../../../../structures/blueprint';
import { blueprint } from '../../compile';

const asked = vi.hoisted(() => ({ containers: 0 }));
vi.mock('../utils/nodeTypes/givesContainer', async (load) => {
  const { givesContainer } = await load<typeof import('../utils/nodeTypes/givesContainer')>();
  return {
    givesContainer: (...given: Parameters<typeof givesContainer>) => {
      asked.containers++;
      return givesContainer(...given);
    },
  };
});

/** Count how often it is asked whether a declaration gives rows or names, for this many fields that are declared like this. */
const countAsked = (fields: number, field: object): number => {
  asked.containers = 0;
  blueprint({
    type: 'object',
    properties: Object.fromEntries(Array.from({ length: fields }, (_, index) => [`f${index}`, field])),
  } as BlueprintSchema);
  return asked.containers;
};
const names = { type: 'object', properties: { a: { type: 'number' } } };
const rows = { type: 'array', items: { type: 'number' } };

it('does not ask which containers a field has that one declaration gives', () => {
  for (const field of [names, rows]) expect(countAsked(110, field)).toBe(countAsked(10, field));
});

it('asks it of a field that two declarations give rows and names', () => {
  const { items } = rows;
  const field = { allOf: [{ items }, { properties: names.properties }] };
  expect(countAsked(20, field)).toBeGreaterThan(countAsked(10, field));
});
