import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

/**
 * An opening's load change refuses only the occurrences along and under its changed paths (rule O1'). Opening a box
 * of n children visits its n - 1 unfilled children once, in the Solve that opens it; the Solve that fills the default
 * visits none of them again; the next operation, whose openings map starts empty, visits none under the box.
 */
it('visits the opened box once per opening and not again for a default filled under it', async () => {
  const run = await buildReachedViewTrial();
  for (const width of [64, 256, 1_024]) {
    expect(run(width, 'default-fills-under-open-box').occurrencesVisitedForOpeningScope, `opening write at ${width}`).toBe(width - 1);
    expect(run(width, 'write-after-opening').occurrencesVisitedForOpeningScope, `next operation at ${width}`).toBe(0);
  }
}, 470_000);
