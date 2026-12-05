import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

it('shares stable flag proofs without rereading borrowed records', async () => {
  const run = await buildReachedViewTrial();
  for (const width of [64, 256, 1_024, 4_096]) {
    const counts = run(width, 'flag-records');
    expect(counts.borrowedRows, `width ${width}`).toBeGreaterThan(0);
    expect(counts.borrowedFlagReplays, `width ${width}`).toBe(0);
    expect(counts.storedFlagAttempts, `width ${width}`).toBe(width);
    expect(counts.storedFlagReadProofs, `width ${width}`).toBe(width);
    expect(counts.flagReportEntries, `width ${width}`).toBe(width);
  }
}, 120_000);
