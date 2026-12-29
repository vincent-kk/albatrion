import { afterEach, expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import * as places from '@/schema-form/core/engine/processes/compile/buildNodes/utils/children/layout/readLayoutPlaces';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';
import { indexRanks } from '../compileGraph/utils/findRootSite/indexRanks';

afterEach(() => vi.restoreAllMocks());

/** Read the root declaration at which the longest beginning of a rank ends. */
const find = (ranks: number[][], rank: number[]) => {
  let at = indexRanks(ranks);
  let found = at.root;
  for (const step of rank) {
    const next = at.next.get(step);
    if (!next) break;
    at = next;
    found = at.root ?? found;
  }
  return found;
};

it.each([
  ['the only one', [[0, 1]], [0, 1, 4], 0],
  ['the longest', [[0], [0, 1], [0, 1, 4, 2]], [0, 1, 4], 1],
  ['the first of equal ones', [[0, 1], [0, 1]], [0, 1], 0],
  ['none beside it', [[0, 1], [2]], [1, 1], undefined],
  ['one that begins every rank', [[], [3]], [2], 0],
  ['none with the rank of a bare reference', [[-1]], [0], undefined],
])('finds %s', (_, ranks, rank, root) => {
  expect(find(ranks, rank)).toBe(root);
});

it('asks the blueprint once for the layout order of each list of declarations', () => {
  const D = {
    type: ['object', 'null'],
    properties: { x: { type: 'number' }, next: { $ref: '#/$defs/D' } },
    allOf: [1, 2, 3, 4].map((x) => ({
      controls: { active: `./x === ${x}` },
      properties: { next: { $ref: '#/$defs/D' } },
    })),
  };
  const input = buildGraphInput(
    blueprint({
      type: 'object',
      $defs: { D },
      properties: { top: { $ref: '#/$defs/D' } },
    } as AuthoredSchema),
  );
  const asked = vi.spyOn(places, 'readLayoutPlaces');
  expect(typeof compileGraph(input)).toBe('object');
  const lists = asked.mock.calls.map(([, declarations]) => declarations);
  expect(lists.length).toBeGreaterThan(0);
  expect(new Set(lists).size).toBe(lists.length);
});
