import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

/**
 * Rows rewritten only because a child range is a new object with equal content (rule R1,
 * design-s7-u4-child-range-final.md, Decision 4): none. Opening n boxes under one holder by one parent write takes
 * about 15 seconds at 64 and more than 450 at 256, so that case is asserted at 64; the wide sibling containers at
 * 64, 256 and 1,024 (forms above about 1,000 fields are not measured).
 */
it('rewrites no row for a child range equal in content', async () => {
  const run = await buildReachedViewTrial();
  expect(run(64, 'open-boxes-under-holder').rowsRewrittenForRangeIdentity, 'open boxes at 64').toBe(0);
  for (const width of [64, 256, 1_024])
    expect(run(width, 'wide-sibling-containers').rowsRewrittenForRangeIdentity, `wide siblings at ${width}`).toBe(0);
}, 470_000);
