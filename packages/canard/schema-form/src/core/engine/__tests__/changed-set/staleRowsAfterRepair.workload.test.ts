// Open item A251: after the gates settle, settleLayout re-projects parts of the tree through
// repairProjection, which carries no checkpoint, so the row directory keeps the child ranges of the
// undecided projection. This file records, per Solve, every repair that changed the public child set
// of a container that stays live, and every container a later Solve serves from the preceding rows
// through readCheckpointContainer; where both happen to one container (the premise), the published
// view is compared with a fresh load of the same data and with the frozen full walk. The product
// modules are observed by vi.mock wraps that call the original and return its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeScene } from './fixtures/staleRowsAfterRepair.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/staleRows/installStaleRowsProbe'));

describe('A251: a container served from rows after a repair, against a fresh load', () => {

  it('corpus K: how often the premise holds, and the verdicts there', async () => {
    const totals = { scenes: 0, repairsChangingChildren: 0, served: 0, premiseSolves: 0, premiseScenes: [] as string[], freshDifferences: [] as string[], walkDifferences: [] as string[] };
    for (const scene of createCorpus()) {
      totals.scenes++;
      const record = await observeScene(scene);
      totals.repairsChangingChildren += record.repairsChangingChildren;
      totals.served += record.served;
      totals.premiseSolves += record.premiseSolves;
      if (record.premise.some((line) => line.includes('served from rows'))) totals.premiseScenes.push(scene.name);
      totals.walkDifferences.push(...record.walkDifferences.map((line) => `${scene.name} ${line}`));
    }
    dumpObserved('a251 corpus', totals);
    expect({ scenes: totals.scenes, premiseSolves: totals.premiseSolves, premiseScenes: totals.premiseScenes }).toEqual({
      scenes: 41,
      premiseSolves: 3,
      premiseScenes: [
        'facts s2c branch closes to terminal and reopens',
        'facts x7 the gate on the defaulted child',
        'scene 2 middle property gated off and on',
      ],
    });
    expect(totals.walkDifferences).toEqual([]);
  });
});
