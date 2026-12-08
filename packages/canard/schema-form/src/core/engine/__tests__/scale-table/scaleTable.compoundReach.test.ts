import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';
import { scaleWidths } from './fixtures/scaleWidths';

it('does not compare compound formula contents for an unrelated edit', async () => {
  const measure = await buildReachedViewTrial();
  for (const width of scaleWidths) {
    const counts = measure(width, 'compound-input');
    expect(counts.formulaComparisonPositions, `width ${width}`).toBe(0);
    expect(counts.formulaEvaluations, `width ${width}`).toBe(0);
  }
}, 120_000);
