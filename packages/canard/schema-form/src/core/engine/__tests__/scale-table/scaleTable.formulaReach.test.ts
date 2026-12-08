import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';
import { scaleWidths } from './fixtures/scaleWidths';

it('borrows unaffected scalar computations under a record edit', async () => {
  const run = await buildReachedViewTrial();
  for (const width of scaleWidths) {
    const counts = run(width, 'formula-records');
    expect(counts.pops, `width ${width}`).toBeLessThanOrEqual(4);
    expect(counts.traversalOpens, `width ${width}`).toBeLessThanOrEqual(3);
    expect(counts.unchangedSiblings, `width ${width}`).toBe(0);
    expect(counts.formulaEvaluations, `width ${width}`).toBe(0);
    expect(counts.keyAdvances, `width ${width}`).toBe(0);
    expect(counts.priorLiveScan, `width ${width}`).toBe(0);
    expect(counts.borrowedRecords, `width ${width}`).toBe(width - 1);
    expect(run(width, 'formula-input').formulaEvaluations, `control, width ${width}`).toBe(1);
  }
}, 120_000);
