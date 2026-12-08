import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';
import { scaleWidths } from './fixtures/scaleWidths';

// Borrowing after a load start (design-s7-u4-opening-coverage, section 6). Before the slice the tip measured
// opening-before-list 133, 517, 2,053 and 8,197 (2n + 5) and subtree-reset 82, 274, 1,042 and 4,114 (n + 18).
it('bounds visits after an opening\'s load start and pins the carried subtree-reset count', async () => {
  const run = await buildReachedViewTrial();
  const openings: number[] = [];
  const resets: number[] = [];
  for (const width of scaleWidths) {
    openings.push(run(width, 'opening-before-list').fieldsVisitedAfterLoadStart);
    resets.push(run(width, 'subtree-reset').fieldsVisitedAfterLoadStart);
  }
  // The five are the opening box's own scope, visited as proposition 4 requires: a field that opens is visited.
  expect(new Set(openings).size, `opening-before-list equal at every width: ${openings.join(', ')}`).toBe(1);
  expect(openings[0], 'opening-before-list at most the opening box\'s own scope').toBeLessThanOrEqual(5);
  // Carried: a load Solve has no borrowable predecessor runs (collectSolvedView.ts:139-142, :207); not added by this slice.
  expect(resets, 'subtree-reset as measured').toStrictEqual([82, 274, 1_042, 4_114].slice(0, scaleWidths.length));
}, 470_000);
