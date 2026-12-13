// Open item A247: the claims of review-s3-binding-agy-answer.md (sections B, D and E) that slice 6
// S3 would rest on, run on the present engine. A not live occurrence is a frame the view walk takes
// with isLive false. Reach (a) is readReachedByJournal (J plus the frame rule of the design's section
// 1); reach (b) is a provisional entry of P's slot bindings when the view starts. Every count is
// pinned whole in NOT_LIVE_PINS; a pin that records a refutation says so in its title.
import { describe, expect, it, vi } from 'vitest';
import {
  createNotLiveCostScene,
  createNotLiveScenes,
} from './fixtures/claims/createNotLiveScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { NOT_LIVE_PINS } from './fixtures/claims/notLivePins';
import { type ReachSolve, type ReachStart, observeNotLiveReach, readReachStart } from './fixtures/claims/observeNotLiveReach';
import type { CorpusScene } from './fixtures/corpus/types';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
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

const notLive = createNotLiveScenes();
const rules = createRuleReadingScenes();
const prover = createProverScenes();
const s2c = corpusK.find(
  ({ name }) => name === 'facts s2c branch closes to terminal and reopens',
)!;
/** Section E: scenes 1 to 4 (with the gated union), and the regression gate of scene 5. */
const sectionE: readonly CorpusScene[] = [
  notLive.E1,
  notLive.E2,
  notLive.E3,
  notLive.E4,
  notLive.E4b,
  s2c,
  rules.R1,
  rules.R3,
  prover[6].scene,
];

describe('A247 C1 to C4: where the view reaches its not live occurrences from', () => {

  it('the scenes of section E, its regression gate and the shared-slot shape of C4', async () => {
    const { totals } = await observeCorpus([...sectionE, notLive.C4]);
    dumpObserved('E', totals);
    expect(totals).toEqual(NOT_LIVE_PINS.E);
  });
});

describe('A247 the premise of scene E1', () => {
  it('refutes it: in Solve 3 of the load J names both /box and /box/g, so no not live occurrence sits outside J', async () => {
    const named: Record<string, boolean[]> = {};
    let start: ReachStart = { named: new Set(), provisional: new Map() };
    const { differences } = await observeFullWalk(notLive.E1, {
      onViewStart: (call) => {
        start = readReachStart(call);
      },
      inspect: (_, label) => {
        named[label] = [start.named.has('/box'), start.named.has('/box/g')];
      },
    });
    expect(differences).toEqual([]);
    expect(named).toEqual({
      'load solve 1': [true, true],
      'load solve 2': [true, true],
      'load solve 3': [true, true],
    });
  });
});

describe('A247 C5: the cost on a form with m not live fields', () => {
  it.each([16, 64, 256])('m = %i', async (size) => {
    const { byScene } = await observeCorpus([createNotLiveCostScene(size)]);
    const rows = Object.values(byScene)[0].map(({ label, reach }) => ({
      label,
      provisional: reach.provisionalEntries,
      visited: reach.visited,
      onlyA: reach.onlyA,
      onlyB: reach.onlyB,
      both: reach.both,
      neither: reach.neither.length,
    }));
    dumpObserved(`C5 ${size}`, rows);
    expect(rows).toEqual(NOT_LIVE_PINS.cost[size]);
  });
});

describe('A247 C6: the scenes of section E, every Solve, product against the frozen full walk', () => {
  it.each(
    [...sectionE, notLive.C4].map((scene) => [scene.name, scene] as const),
  )('%s', async (name, scene) => {
    const { byScene } = await observeCorpus([scene]);
    const facts = byScene[name].map(({ label, reach, facts: lines }) => ({
      label,
      outsideJ: reach.outsideJ,
      facts: lines,
    }));
    dumpObserved(name, facts);
    expect(facts).toEqual(NOT_LIVE_PINS.scenes[name]);
  });
});
