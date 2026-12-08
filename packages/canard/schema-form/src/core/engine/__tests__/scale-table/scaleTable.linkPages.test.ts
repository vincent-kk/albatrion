import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';
import { scaleWidths } from './fixtures/scaleWidths';

/**
 * Levels of a 32-way page directory addressing every link block below a lifetime bound.
 * @param bound - Exclusive bound of the lifetimes whose links the directory may hold
 * @returns Pages on the longest path from the root to a leaf page.
 */
function readDirectoryLevels(bound: number): number {
  // A link page packs 10 keys: each key has three slots (its leaf, and the branches keyed by it on the
  // right start or the left end of their boundary), and 3 · 10 bits fit one 32-bit mask.
  const blocks = Math.ceil(bound / 10);
  let levels = 1;
  while (32 ** levels < blocks) levels++;
  return levels;
}

it('reads each parent link through at most one page per directory level', async () => {
  const run = await buildReachedViewTrial();
  for (const width of scaleWidths) {
    const counts = run(width);
    expect(counts.linkSteps, `width ${width}`).toBeGreaterThan(0);
    // One page per level: the descent never revisits a level.
    expect(counts.maxLinkPageHops, `width ${width}`).toBeLessThanOrEqual(counts.maxLinkLevels);
    // The trial allocates fewer than 4 lifetimes per record, so the directory stays this shallow.
    const levels = readDirectoryLevels(4 * width);
    expect(counts.maxLinkLevels, `width ${width}`).toBeLessThanOrEqual(levels);
    expect(counts.maxLinkPageHops, `width ${width}`).toBeLessThanOrEqual(levels);
  }
}, 120_000);

it('reads each contributor link through one page per level, over a key range that follows the ids issued, not the width', async () => {
  const run = await buildReachedViewTrial();
  for (const width of scaleWidths) {
    const counts = run(width);
    expect(counts.contributorLinkSteps, `width ${width}`).toBeGreaterThan(0);
    expect(counts.maxContributorLinkPageHops, `width ${width}`).toBeLessThanOrEqual(counts.maxContributorLinkLevels);
    // Handles and branches are keyed by issued identities, so the directory addresses every id issued so far.
    expect(counts.maxContributorLinkLevels, `width ${width}`)
      .toBeLessThanOrEqual(readDirectoryLevels(counts.contributorIdsIssued));
  }
}, 120_000);
