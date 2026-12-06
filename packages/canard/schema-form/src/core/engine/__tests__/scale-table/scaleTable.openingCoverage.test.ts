import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

// Borrowing after a load start (design-s7-u4-opening-coverage, section 6). Before the slice the tip measured
// opening-before-list 133, 517, 2,053 and 8,197 (2n + 5) and subtree-reset 82, 274, 1,042 and 4,114 (n + 18).
it('visits no field after a load start that the operation did not change', async () => {
  const run = await buildReachedViewTrial();
  const resets: number[] = [];
  for (const width of [64, 256, 1_024, 4_096]) {
    expect(run(width, 'opening-before-list').fieldsVisitedAfterLoadStart, `opening-before-list at ${width}`).toBe(0);
    resets.push(run(width, 'subtree-reset').fieldsVisitedAfterLoadStart);
  }
  expect(new Set(resets).size, `subtree-reset equal at every width: ${resets.join(', ')}`).toBe(1);
  expect(resets[0], 'subtree-reset at most the scope and its fixed reach').toBeLessThanOrEqual(18);
}, 470_000);
