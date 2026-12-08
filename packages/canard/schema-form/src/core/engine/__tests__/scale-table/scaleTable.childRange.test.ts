import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

/**
 * Rows rewritten only because a child range is a new object with equal content (rule R1): none. Opening 64 boxes
 * under one holder by one parent write takes about 15 seconds and 256 boxes do not finish within one call's limit, so
 * the open-boxes case is asserted at 64. The wide case is asserted at 64, 256 and 1,024 containers of 64 children
 * each (4,160, 16,640 and 66,560 fields).
 */
it('rewrites no row for a child range equal in content', async () => {
  const run = await buildReachedViewTrial();
  expect(run(64, 'open-boxes-under-holder').rowsRewrittenForRangeIdentity, 'open boxes at 64').toBe(0);
  for (const width of [64, 256, 1_024])
    expect(run(width, 'wide-sibling-containers').rowsRewrittenForRangeIdentity, `wide siblings at ${width}`).toBe(0);
}, 470_000);
