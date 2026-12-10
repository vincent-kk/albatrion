// The claims of the second review of the one-rule design (H1, M2, M4, M5, M7, H2), each pinned on
// what the present code does, with judge W's comparison in every Solve except M7's measurement, which
// counts like viewVisits.scaling.test.ts (the measured operation only, no frozen walk; W runs on the same
// scale scenarios at 64 inside K).
import { describe, expect, it, vi } from 'vitest';

import { createFailureScenes, thrown } from './fixtures/claims/createFailureScenes';
import { SECOND_REVIEW_FACTS } from './fixtures/claims/secondReviewPins';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeSolves } from './fixtures/secondReviewClaims.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/claims/installClaimsProbe'));

describe('M4 and M5 on K', () => {

  it('M5: every Solve whose canonicalBindings.previous is undefined while previouslyLiveInstances is not empty, on K and the failing scenes, with its step', async () => {
    const { failure, transientFailure } = createFailureScenes();
    const lines: string[] = [];
    thrown.length = 0;
    for (const scene of [...createCorpus(), failure, transientFailure]) {
      const { solves, differences } = await observeSolves(scene);
      expect(differences).toEqual([]);
      for (const { label, call } of solves)
        if (!call.input.canonicalBindings?.previous && call.input.previouslyLiveInstances.size > 0)
          lines.push(`${scene.name} ${label}: previously live ${call.input.previouslyLiveInstances.size}, load ${call.input.load !== undefined}`);
    }
    const facts = { lines, thrown: [...thrown] };
    dumpObserved('M5', facts);
    expect(facts).toEqual(SECOND_REVIEW_FACTS.M5);
  });
});
