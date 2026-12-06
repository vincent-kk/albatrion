import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';

/**
 * A field that is not live receives a new provisional lifetime in every Solve, so each
 * occurrence that is not live is changed by every operation and is visited: the plain path
 * of collectSolvedView pushes it once from its parent and pops it once. These pins hold
 * that linear term to one visit and one open per such occurrence, on top of the constant
 * reach of the write, and require every live occurrence outside it to stay borrowed.
 */
it('visits each occurrence of an object that is not live once and borrows the live rest', async () => {
  const run = await buildReachedViewTrial();
  for (const width of [64, 256]) {
    const counts = run(width, 'inactive-records');
    // `/rows`, its records and their two scalars are not live.
    const notLive = 1 + 3 * width;
    expect(counts.pops, `width ${width}`).toBeLessThanOrEqual(notLive + 4);
    expect(counts.traversalOpens, `width ${width}`).toBeLessThanOrEqual(notLive + 3);
    expect(counts.unchangedSiblings, `width ${width}`).toBe(0);
    // `/on` is the one live occurrence the write does not reach.
    expect(counts.borrowedRows, `width ${width}`).toBe(1);
  }
}, 120_000);

it('visits each inactive gated object once and borrows its live siblings', async () => {
  const run = await buildReachedViewTrial();
  for (const width of [64, 256]) {
    const counts = run(width, 'gated-inner-records');
    // Each record holds `inner`, `k`, `m` and two items of `m`, all not live; the record
    // itself is visited once as the owner of that changed child, and `/rows` once above it.
    const notLive = 5 * width;
    expect(counts.pops, `width ${width}`).toBeLessThanOrEqual(notLive + width + 1 + 2);
    expect(counts.traversalOpens, `width ${width}`).toBeLessThanOrEqual(notLive + width + 1 + 1);
    expect(counts.unchangedSiblings, `width ${width}`).toBe(0);
    // `/on` and the live `value` and `g` of every record stay borrowed.
    expect(counts.borrowedRows, `width ${width}`).toBe(1 + 2 * width);
  }
}, 120_000);
