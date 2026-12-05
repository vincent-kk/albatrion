import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

it('counts traversal and native output separately for an installed extent', async () => {
  const run = await buildReachedViewTrial();
  for (const width of [64, 256, 1_024, 4_096]) {
    const counts = run(width);
    expect(counts.pops, `width ${width}`).toBeLessThanOrEqual(4);
    expect(counts.traversalOpens, `width ${width}`).toBeLessThanOrEqual(3);
    expect(counts.unchangedSiblings, `width ${width}`).toBe(0);
    expect(counts.publicationFinishVisits, `width ${width}`).toBe(0);
    expect(counts.radixRouteDigits, `width ${width}`)
      .toBe(counts.radixRouteSteps - counts.radixSentinels);
    expect(counts.radixDigitReads, `width ${width}`)
      .toBe(counts.radixRouteDigits + counts.radixKeyDigits);
    expect(counts.borrowedObservations, `width ${width}`).toBeGreaterThan(0);
    expect(counts.borrowedObservations, `width ${width}`).toBe(counts.borrowedReadingChecks);
    expect(counts.localPublicationCaptures, `installed records, width ${width}`).toBe(0);
    expect(run(width, 'flat-write').localPublicationCaptures, `flat, width ${width}`).toBe(0);
  }
}, 120_000);
