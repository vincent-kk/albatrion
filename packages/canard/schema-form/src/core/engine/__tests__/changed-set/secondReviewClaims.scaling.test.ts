// The claims of the second review of the one-rule design (H1, M2, M4, M5, M7, H2), each pinned on
// what the present code does, with judge W's comparison in every Solve except M7's measurement, which
// counts like viewVisits.scaling.test.ts (the measured operation only, no frozen walk; W runs on the same
// scale scenarios at 64 inside K).
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { SECOND_REVIEW_FACTS } from './fixtures/claims/secondReviewPins';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { countIterations } from './fixtures/secondReviewClaims.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/claims/installClaimsProbe'));

describe('M7 the loop over previouslyLiveInstances after the walk', () => {

  it('counts, per measured scale operation at 64, 256 and 1,024, the Solves, the loop runs and the keys it iterates', () => {
    const observed: Record<string, Record<number, { solves: number; runs: number; keys: number; previouslyLive: number }>> = {};
    for (const [name, createScenario] of Object.entries(scenarios))
      for (const size of [64, 256, 1024]) {
        const counts = { solves: 0, runs: 0, keys: 0, previouslyLive: 0 };
        let isMeasuring = false;
        fullWalkProbe.runsFrozenWalk = false;
        fullWalkProbe.onViewStart = ({ input }) => {
          if (!isMeasuring) return;
          counts.solves++;
          counts.previouslyLive += input.previouslyLiveInstances.size;
          countIterations(input.previouslyLiveInstances, counts);
        };
        fullWalkProbe.onView = ({ input }) => {
          Reflect.deleteProperty(input.previouslyLiveInstances, Symbol.iterator);
        };
        try {
          const run = prepareScenario(createScenario(size), sourceEngine);
          isMeasuring = true;
          run();
        } finally {
          disarmFullWalkProbe();
        }
        (observed[name] ??= {})[size] = counts;
      }
    dumpObserved('M7', observed);
    expect(observed).toEqual(SECOND_REVIEW_FACTS.M7);
  }, 300_000);
});
