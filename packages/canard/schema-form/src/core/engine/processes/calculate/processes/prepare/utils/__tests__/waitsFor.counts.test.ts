import { expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const sought = vi.hoisted(() => ({ searches: 0, isAttached: false }));
vi.mock('../compileGraph/utils/compileSelectionField/bindGateOccurrence/waitsFor', async (load) => {
  const { waitsFor } = await load<typeof import('../compileGraph/utils/compileSelectionField/bindGateOccurrence/waitsFor')>();
  sought.isAttached = true;
  return {
    waitsFor: (...given: Parameters<typeof waitsFor>) => {
      sought.searches++;
      return waitsFor(...given);
    },
  };
});

/** Count the searches for a cycle while definitions are bound of which each brings others under a condition. */
function countSearches(length: number, listNext: (at: number) => readonly number[]): number {
  const definitions = Array.from({ length: length + 1 }, (_, at) => [
    `W${at}`,
    {
      type: 'object',
      properties: { [`w${at}`]: { type: 'number' } },
      allOf: listNext(at)
        .filter((next) => next <= length)
        .map((next) => ({ $ref: `#/$defs/W${next}`, controls: { active: next % 2 ? '/seed > 0' : '/on === 1' } })),
    },
  ]);
  const schema = {
    type: 'object',
    properties: { on: { type: 'number' }, seed: { type: 'number' }, p: { $ref: '#/$defs/W0' } },
    $defs: Object.fromEntries(definitions),
  } as AuthoredSchema;
  // None is expected, so the count has to come from the module that would search.
  expect(sought.isAttached).toBe(true);
  sought.searches = 0;
  expect(typeof compileGraph(buildGraphInput(blueprint(schema)))).toBe('object');
  return sought.searches;
}

it.each<[string, (at: number) => readonly number[]]>([
  ['the next one', (at) => [at + 1]],
  ['the next two', (at) => [at + 1, at + 2]],
])('looks for no cycle where no way to a condition can close one: %s', (_, listNext) => {
  for (const length of [8, 16, 32, 64]) expect(countSearches(length, listNext)).toBe(0);
});
