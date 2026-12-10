// Open item A247: the claims of review-s3-binding-agy-answer.md (sections B, D and E) that slice 6
// S3 would rest on, run on the present engine. A not live occurrence is a frame the view walk takes
// with isLive false. Reach (a) is readReachedByJournal (J plus the frame rule of the design's section
// 1); reach (b) is a provisional entry of P's slot bindings when the view starts. Every count is
// pinned whole in NOT_LIVE_PINS; a pin that records a refutation says so in its title.
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { NOT_LIVE_PINS } from './fixtures/claims/notLivePins';
import { type ReachStart, readReachStart, readSolveReach } from './fixtures/claims/observeNotLiveReach';
import {
  disarmFullWalkProbe,
  fullWalkProbe,
} from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { type CorpusReach, emptyTotals, addSolve } from './fixtures/notLiveReach.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/**
 * Run one scale scenario at one size without the frozen walk; every Solve is totalled, and the
 * Solves of the measured operation also apart.
 */
function observeScale(
  name: string,
  size: number,
): { all: CorpusReach; measured: CorpusReach } {
  const all = emptyTotals();
  const measured = emptyTotals();
  let isMeasuring = false;
  let start: ReachStart = { named: new Set(), provisional: new Map() };
  let solve = 0;
  fullWalkProbe.runsFrozenWalk = false;
  fullWalkProbe.onViewStart = (call) => {
    start = readReachStart(call);
  };
  fullWalkProbe.onView = (call) => {
    if (!call.product) return;
    solve++;
    const reach = readSolveReach(call, start);
    addSolve(all, `scale ${name} ${size} solve ${solve}`, { reach });
    if (isMeasuring)
      addSolve(measured, `scale ${name} ${size} solve ${solve}`, { reach });
  };
  try {
    const run = prepareScenario(
      scenarios[name as keyof typeof scenarios](size),
      sourceEngine,
    );
    isMeasuring = true;
    run();
  } finally {
    disarmFullWalkProbe();
  }
  return { all, measured };
}

describe('A247 C1 to C4: where the view reaches its not live occurrences from', () => {

  it.each(Object.keys(scenarios))(
    'scale %s at 64, 256 and 1,024',
    (name) => {
      const observed: Record<
        number,
        { all: CorpusReach; measured: CorpusReach }
      > = {};
      for (const size of [64, 256, 1024])
        observed[size] = observeScale(name, size);
      dumpObserved(`scale ${name}`, observed);
      expect(observed).toEqual(NOT_LIVE_PINS.scale[name]);
    },
    300_000,
  );
});
