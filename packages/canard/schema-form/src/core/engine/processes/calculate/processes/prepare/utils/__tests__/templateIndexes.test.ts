import { afterEach, expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import * as places from '@/schema-form/core/engine/processes/compile/buildNodes/utils/children/layout/readLayoutPlaces';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';
import { rebaseStanding } from '../../../../../../foundations/utils/ranks/rebaseStanding';
import { findRoot } from '../compileGraph/utils/findStanding/findRoot';
import { indexRanks } from '../compileGraph/utils/findStanding/indexRanks';

afterEach(() => vi.restoreAllMocks());

/** Where a declaration stands, by its rank and the references followed at each level. */
const stand = (rank: number[], depths: number[] = []) => ({ rank, depths });

it.each([
  ['the only one', [[0, 1]], [0, 1, 4], 0],
  ['the longest', [[0], [0, 1], [0, 1, 4, 2]], [0, 1, 4], 1],
  // A reference that says nothing has the rank of its target, which stands behind it, and holds no field.
  ['the last of equal ones', [[0, 1], [0, 1]], [0, 1], 1],
  ['none beside it', [[0, 1], [2]], [1, 1], -1],
  ['one that begins every rank', [[], [3]], [2], 0],
  ['none with the rank of a bare reference', [[-1]], [0], -1],
])('finds %s', (_, ranks, rank, root) => {
  const roots = ranks.map((each) => stand(each));
  expect(
    findRoot(indexRanks(roots, new Set()), roots, stand(rank), () => true, roots.length),
  ).toBe(root);
});

/** The first properties of a reference, of its target and of the target of that one have one rank. */
const tied = [[0, 0], [1, 0], [2, 0]].map((depths) => stand([0, 0], depths));

it('tells root declarations of one rank apart by the references that lead to them', () => {
  const find = (depths: number[]) =>
    findRoot(
      indexRanks(tied, new Set()),
      tied,
      stand([0, 0, 0, 1], depths),
      () => true,
      tied.length,
    );
  expect([[0, 0, 0], [1, 0, 0], [2, 0, 0]].map(find)).toEqual([0, 1, 2]);
  // The target of a reference that is the root itself stands in its run.
  expect(find([1, 1, 0])).toBe(1);
});

it('tells two inputs of one rank apart where a shared template stands elsewhere', () => {
  const bound = {
    template: [[0, 0], [0, 0]],
    place: [[4, 1, 0, 0], [4, 1, 0, 0]],
    depths: { template: [[0, 0], [1, 0]], place: [[0, 3, 0], [0, 4, 0]] },
  };
  const move = (depths: number[]) =>
    rebaseStanding(stand([0, 0, 1, 2], depths), bound);
  expect(move([0, 0, 0])).toEqual(stand([4, 1, 0, 0, 1, 2], [0, 3, 0, 0]));
  expect(move([1, 1, 2])).toEqual(stand([4, 1, 0, 0, 1, 2], [0, 4, 1, 2]));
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
