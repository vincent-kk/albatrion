import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

const variants = [
  'formula-dormant',
  'formula-omission',
  'formula-recursion',
  'formula-origin-dormant',
] as const;

it('borrows all untouched records across dormant and nontransparent layouts', async () => {
  const run = await buildReachedViewTrial();
  const width = 64;
  for (const variant of variants) {
    const counts = run(width, variant);
    expect(counts.pops, variant).toBeLessThanOrEqual(4);
    expect(counts.traversalOpens, variant).toBeLessThanOrEqual(3);
    expect(counts.unchangedSiblings, variant).toBe(0);
    expect(counts.formulaEvaluations, variant).toBe(0);
    expect(counts.keyAdvances, variant).toBe(0);
    expect(counts.dormantRebindings, variant).toBe(0);
    expect(counts.zeroWidthIntervals, variant).toBeGreaterThan(0);
    expect(counts.borrowedRecords, variant).toBe(width - 1);
    if (variant === 'formula-omission')
      expect(counts.localPublicationCaptures).toBeGreaterThan(0);
    if (variant === 'formula-origin-dormant')
      expect(counts.publicationRepairIterations).toBeGreaterThan(0);
  }
}, 120_000);
