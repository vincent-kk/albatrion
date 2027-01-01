import { describe, expect, it } from 'vitest';

import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { comparePaths } from '../ranks/createRankReader/comparePaths';
import { flattenPath } from '../ranks/createRankReader/flattenPath';
import type { RankPath } from '../ranks/createRankReader/types/rankPath';

const path = (steps: readonly number[], around?: RankPath): RankPath => ({
  steps,
  around,
  depth: around ? around.depth + 1 : 0,
});

describe('comparePaths', () => {
  const shared = path([1, 2]);
  it.each<[string, RankPath, RankPath, number]>([
    ['by the first step that differs', path([1, 0], shared), path([1, 3], shared), -1],
    ['as equal where the templates divide the same steps elsewhere', path([3], path([0, 1], shared)), path([1, 3], path([0], shared)), 0],
    ['one before another that goes on', shared, path([0, 0], shared), -1],
    ['behind what they have in common, however deep each is', path([0], path([9], path([5], shared))), path([6], shared), -1],
    ['from the form on where they have nothing in common', path([2], path([1])), path([1, 1]), 1],
  ])('compares ranks %s', (_, left, right, order) => {
    expect(Math.sign(comparePaths(left, right))).toBe(order);
    expect(Math.sign(comparePaths(right, left))).toBe(0 - order);
    expect(Math.sign(compareNumberLists(flattenPath(left), flattenPath(right)))).toBe(order);
  });
});
