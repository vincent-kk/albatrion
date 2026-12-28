import { beforeEach, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

import type * as places from '../listPlacesBelow';

const listed = vi.hoisted(() => ({ places: 0 }));
vi.mock('../listPlacesBelow', async (load) => {
  const original = await load<typeof places>();
  return {
    ...original,
    listPlacesBelow: (...args: Parameters<typeof places.listPlacesBelow>) => {
      const found = original.listPlacesBelow(...args);
      listed.places += found.length;
      return found;
    },
  };
});
beforeEach(() => {
  listed.places = 0;
});

const number = { type: 'number' };

/** Open a form that reads a number below `depth` objects of a row, each of which another fragment declares a number. */
function countPlaces(depth: number): number {
  let row: object = { type: 'object', properties: { v: number } };
  let value: object = { v: 5 };
  for (let index = 0; index < depth; index++) {
    const declare = (on: number, p: object) => ({
      controls: { active: `/on === ${on}` },
      properties: { p },
    });
    row = {
      type: 'object',
      properties: {},
      allOf: [declare(1, row), declare(0, number)],
    };
    value = { p: value };
  }
  const derived = `/r/0${'/p'.repeat(depth)}/v + 1`;
  listed.places = 0;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: number,
        r: { type: 'array', items: row },
        d: { ...number, controls: { derived } },
      },
    } as AuthoredSchema,
    defaultValue: { on: 1, r: [value] },
  });
  expect(root.find('/d')?.value).toBe(6);
  return listed.places;
}

it('lists as many declarations for every level of an address', () => {
  const [shallow, middle, deep] = [2, 4, 6].map(countPlaces);
  expect(shallow).toBeGreaterThan(0);
  expect(deep! - middle!).toBe(middle! - shallow!);
});
