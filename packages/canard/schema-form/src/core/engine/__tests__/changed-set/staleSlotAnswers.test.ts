// Contract review of slice 6 S3b, claim 1 (finding H1), part 1a: the premise of "term (a) without
// its slot clause can retire a live lifetime". In every Solve with a preceding view, read before the
// product close runs: the (slot, lifetime) pairs where the preceding bindings answer a lifetime live
// in the opened directory whose held reading sits at another slot (a stale answer), which of them sit
// at a reached occurrence's slot, and which of those the pass did not publish (the premise). Run over
// corpus K, every scene family of the asked-close runs and the scale rows at 64 and 256, with judge W.
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { createFailureScenes } from './fixtures/claims/createFailureScenes';
import { createNotLiveScenes } from './fixtures/claims/createNotLiveScenes';
import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import {
  type StaleSlotSolve,
  armStaleSlots,
  observeStaleSlots,
  readStaleSlots,
} from './fixtures/claims/observeStaleSlots';
import type { AnswerPaths } from './fixtures/claims/staleSlotProbe';
import { STALE_SLOT_PINS } from './fixtures/claims/staleSlotPins';
import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import { compareViewSnapshots } from './fixtures/fullWalk/compareViewSnapshots';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readWalkSnapshots } from './fixtures/fullWalk/readWalkSnapshots';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(async () => {
  await import('./fixtures/fullWalk/installFullWalkProbe');
  await import('./fixtures/claims/installStaleSlotProbe');
});

/** Totals of a family over its Solves with a preceding view. */
interface FamilyStale {
  solves: number;
  /** Slots where the preceding bindings answer a held lifetime live in the opened directory. */
  answered: number;
  /** The path every slot's answer took. */
  paths: AnswerPaths;
  stale: number;
  staleReached: number;
  /** The first ten stale answers, each with its scene and Solve. */
  firstStale: string[];
  /** Every stale answer at a reached slot whose lifetime was not published. */
  premise: string[];
  /** Solves where the close's departures, the product's or the frozen walk's lost lifetimes differ. */
  departedDiffer: string[];
  w: string[];
}

const emptyFamily = (): FamilyStale => ({
  solves: 0,
  answered: 0,
  paths: { provisional: 0, rowHeldReading: 0, rowOtherReading: 0, noHead: 0, headUnpublished: 0, other: 0 },
  stale: 0,
  staleReached: 0,
  firstStale: [],
  premise: [],
  departedDiffer: [],
  w: [],
});

/** Add one Solve's record to a family total. */
function addSolve(totals: FamilyStale, where: string, solve: StaleSlotSolve): void {
  totals.solves++;
  totals.answered += solve.answered;
  for (const key of Object.keys(totals.paths) as (keyof AnswerPaths)[])
    totals.paths[key] += solve.paths[key];
  totals.stale += solve.stale.length;
  totals.staleReached += solve.stale.filter((line) => / reached/.test(line)).length;
  for (const line of solve.stale)
    if (totals.firstStale.length < 10) totals.firstStale.push(`${where} ${line}`);
  for (const line of solve.premise) totals.premise.push(`${where} ${line}`);
  const sorted = (lines: readonly string[]) => [...lines].sort().join(', ');
  if (
    sorted(solve.frozenGone) !== sorted(solve.productGone) ||
    sorted(solve.closeDeparted.filter((line) => solve.frozenGone.includes(line))) !==
      sorted(solve.closeDeparted)
  )
    totals.departedDiffer.push(
      `${where} frozen [${sorted(solve.frozenGone)}] product [${sorted(solve.productGone)}] close [${sorted(solve.closeDeparted)}]`,
    );
}

const families: Readonly<Record<string, () => readonly CorpusScene[]>> = {
  K: createCorpus,
  view: createViewScenes,
  otherFamily: () => createOtherFamilyScenes([]),
  finding: () => Object.values(createFindingScenes()),
  prover: () => Object.values(createProverScenes()).map(({ scene }) => scene),
  failure: () => Object.values(createFailureScenes()),
  notLive: () => Object.values(createNotLiveScenes()),
  ruleReading: () => Object.values(createRuleReadingScenes()),
  presence: () => Object.values(createPresenceScenes()),
};

describe('claim 1a: stale answers of the preceding bindings, and the premise of finding H1', () => {
  it.each(Object.keys(families))('family %s', async (family) => {
    const totals = emptyFamily();
    for (const scene of families[family]()) {
      const { solves, w } = await observeStaleSlots(scene);
      for (const line of w) totals.w.push(`${scene.name} ${line}`);
      for (const solve of solves) addSolve(totals, `${scene.name} ${solve.label}`, solve);
    }
    dumpObserved(`family ${family}`, totals);
    expect(totals).toEqual(STALE_SLOT_PINS.families[family]);
  });

  it.each(Object.keys(scenarios))(
    'scale %s at 64 and 256',
    (name) => {
      const observed: Record<number, FamilyStale> = {};
      for (const size of [64, 256]) {
        const totals = emptyFamily();
        let solve = 0;
        let failures: string[] = [];
        fullWalkProbe.onViewStart = armStaleSlots;
        fullWalkProbe.onView = (call) => {
          solve++;
          const label = `solve ${solve}`;
          const snapshots = readWalkSnapshots(call, label, failures);
          failures = snapshots.failures;
          for (const difference of compareViewSnapshots(snapshots.product, snapshots.readFrozen()))
            totals.w.push(`${label} ${difference}`);
          const record = readStaleSlots(call, label);
          if (record) addSolve(totals, `scale ${name} ${size} solve ${solve}`, record);
        };
        try {
          prepareScenario(scenarios[name as keyof typeof scenarios](size), sourceEngine)();
        } finally {
          disarmFullWalkProbe();
        }
        observed[size] = totals;
      }
      dumpObserved(`scale ${name}`, observed);
      expect(observed).toEqual(STALE_SLOT_PINS.scale[name]);
    },
    300_000,
  );
});
