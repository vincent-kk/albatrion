// Open item A247: the claims of review-s3-binding-agy-answer.md (sections B, D and E) that slice 6
// S3 would rest on, run on the present engine. A not live occurrence is a frame the view walk takes
// with isLive false. Reach (a) is readReachedByJournal (J plus the frame rule of the design's section
// 1); reach (b) is a provisional entry of P's slot bindings when the view starts. Every count is
// pinned whole in NOT_LIVE_PINS; a pin that records a refutation says so in its title.
import { describe, expect, it, vi } from 'vitest';
import { NOT_LIVE_PINS } from './fixtures/claims/notLivePins';
import { type ReachSolve, observeNotLiveReach } from './fixtures/claims/observeNotLiveReach';
import type { CorpusScene } from './fixtures/corpus/types';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { type CorpusReach, emptyTotals, addSolve, corpusK } from './fixtures/notLiveReach.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Run scenes with W and total their reach; W must see no difference in any Solve. */
async function observeCorpus(
  scenes: readonly CorpusScene[],
): Promise<{ totals: CorpusReach; byScene: Record<string, ReachSolve[]> }> {
  const totals = emptyTotals();
  const byScene: Record<string, ReachSolve[]> = {};
  for (const scene of scenes) {
    const { solves, differences } = await observeNotLiveReach(scene);
    expect(differences, scene.name).toEqual([]);
    byScene[scene.name] = solves;
    for (const solve of solves)
      addSolve(totals, `${scene.name} ${solve.label}`, solve);
  }
  return { totals, byScene };
}

describe('A247 C1 to C4: where the view reaches its not live occurrences from', () => {
  it('corpus K', async () => {
    const { totals } = await observeCorpus(corpusK);
    dumpObserved('K', totals);
    expect(totals).toEqual(NOT_LIVE_PINS.K);
  });
});
