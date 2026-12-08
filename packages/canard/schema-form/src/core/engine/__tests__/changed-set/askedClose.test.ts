// Design design-s3-kept-and-close-2.md, run BEFORE it is built: its section 1 recurrence (hold, the
// lifetime an occurrence carries, reach, asked with its no-hold disjunct and terms (a), (b), (c),
// departed, kept) computed in the test, against judge W's frozen full walk in every Solve with a
// preceding view (run 1), with lemma L, the unreached occurrences (run 2) and the slot lookups of the
// view walk (run 3) read in the same Solves. Every count is pinned whole in ASKED_PINS.
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { ASKED_PINS } from './fixtures/claims/askedPins';
import { createFailureScenes } from './fixtures/claims/createFailureScenes';
import { createNotLiveScenes } from './fixtures/claims/createNotLiveScenes';
import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import {
  type AskedSolve,
  createAskedListeners,
  observeAskedClose,
} from './fixtures/claims/observeAskedClose';
import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';
import {
  disarmFullWalkProbe,
  fullWalkProbe,
} from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** Totals of a family over its Solves with a preceding view. */
interface FamilyAsked {
  solves: number;
  lifetimes: number;
  asked: number;
  departedBy: Record<string, number>;
  differences: string[];
  kept: { same: number; equal: number; differ: string[] };
  lemma: { checked: number; exceptions: string[] };
  unreached: { checked: number; noTree: number; exceptions: string[] };
  lookups: { walk: number; after: Record<string, number>; exceptions: string[] };
  w: string[];
}

const emptyFamily = (): FamilyAsked => ({
  solves: 0,
  lifetimes: 0,
  asked: 0,
  departedBy: { 'no-hold': 0, a: 0, b: 0, c: 0 },
  differences: [],
  kept: { same: 0, equal: 0, differ: [] },
  lemma: { checked: 0, exceptions: [] },
  unreached: { checked: 0, noTree: 0, exceptions: [] },
  lookups: { walk: 0, after: {}, exceptions: [] },
  w: [],
});

/** Add one Solve's record to a family total, naming each listed case by scene and Solve. */
function addSolve(totals: FamilyAsked, where: string, solve: AskedSolve): void {
  totals.solves++;
  totals.lifetimes += solve.lifetimes;
  totals.asked += solve.asked;
  for (const [term, count] of Object.entries(solve.departedBy))
    totals.departedBy[term] += count;
  for (const line of solve.differences) totals.differences.push(`${where} ${line}`);
  totals.kept.same += solve.kept.same;
  totals.kept.equal += solve.kept.equal;
  for (const line of solve.kept.differ) totals.kept.differ.push(`${where} ${line}`);
  totals.lemma.checked += solve.lemma.checked;
  for (const line of solve.lemma.exceptions) totals.lemma.exceptions.push(`${where} ${line}`);
  if (solve.unreached === 'no P tree') totals.unreached.noTree++;
  else {
    totals.unreached.checked += solve.unreached.checked;
    for (const line of solve.unreached.exceptions)
      totals.unreached.exceptions.push(`${where} ${line}`);
  }
  totals.lookups.walk += solve.lookups.walk;
  for (const [caller, count] of Object.entries(solve.lookups.after))
    totals.lookups.after[caller] = (totals.lookups.after[caller] ?? 0) + count;
  for (const line of solve.lookups.exceptions)
    totals.lookups.exceptions.push(`${where} ${line}`);
}

/** Run scenes with W and total their records; W's differences are recorded, not asserted. */
async function observeFamily(scenes: readonly CorpusScene[]): Promise<FamilyAsked> {
  const totals = emptyFamily();
  for (const scene of scenes) {
    const { solves, differences } = await observeAskedClose(scene);
    for (const line of differences) totals.w.push(`${scene.name} ${line}`);
    for (const { label, solve } of solves) addSolve(totals, `${scene.name} ${label}`, solve);
  }
  return totals;
}

/** Per Solve with a preceding view, in Solve order, each column as space-separated integers. */
interface ScaleColumns {
  /** Solve numbers; the measured operation's are marked with a trailing `m`. */
  solves: string;
  closeAsked: string;
  closeProbes: string;
  topGroups: string;
  childrenRead: string;
  reached: string;
}

/** One scale scenario at one size, with the frozen walk: totals and the per-Solve columns. */
function observeScale(name: string, size: number): { totals: FamilyAsked; perSolve: ScaleColumns } {
  const totals = emptyFamily();
  const columns: Record<keyof ScaleColumns, string[]> = {
    solves: [],
    closeAsked: [],
    closeProbes: [],
    topGroups: [],
    childrenRead: [],
    reached: [],
  };
  let solve = 0;
  let isMeasuring = false;
  const listeners = createAskedListeners((record) => {
    addSolve(totals, `scale ${name} ${size} solve ${solve}`, record);
    columns.solves.push(`${solve}${isMeasuring ? 'm' : ''}`);
    columns.closeAsked.push(String(record.asked));
    columns.closeProbes.push(String(record.groups));
    columns.topGroups.push(String(record.topGroups));
    columns.childrenRead.push(String(record.childrenRead));
    columns.reached.push(String(record.reached));
  });
  fullWalkProbe.onViewStart = listeners.onViewStart;
  fullWalkProbe.onView = (call) => {
    solve++;
    listeners.inspect(call);
  };
  try {
    const run = prepareScenario(scenarios[name as keyof typeof scenarios](size), sourceEngine);
    isMeasuring = true;
    run();
  } finally {
    disarmFullWalkProbe();
  }
  const perSolve = Object.fromEntries(
    Object.entries(columns).map(([key, values]) => [key, values.join(' ')]),
  ) as unknown as ScaleColumns;
  return { totals, perSolve };
}

const prover = createProverScenes();
const families: Readonly<Record<string, readonly CorpusScene[]>> = {
  K: createCorpus(),
  view: createViewScenes(),
  otherFamily: createOtherFamilyScenes([]),
  finding: Object.values(createFindingScenes()),
  prover: Object.values(prover).map(({ scene }) => scene),
  failure: Object.values(createFailureScenes()),
  notLive: Object.values(createNotLiveScenes()),
  ruleReading: Object.values(createRuleReadingScenes()),
  presence: Object.values(createPresenceScenes()),
};

describe('runs 1 to 3: the asked close against the frozen full walk', () => {
  it.each(Object.keys(families))('family %s', async (family) => {
    const totals = await observeFamily(families[family]);
    dumpObserved(`family ${family}`, totals);
    expect(totals).toEqual(ASKED_PINS.families[family]);
  });

  it.each(Object.keys(scenarios))(
    'scale %s at 64, 256 and 1,024',
    (name) => {
      const observed: Record<number, { totals: FamilyAsked; perSolve: ScaleColumns }> = {};
      for (const size of [64, 256, 1024]) observed[size] = observeScale(name, size);
      dumpObserved(`scale ${name}`, observed);
      expect(observed).toEqual(ASKED_PINS.scale[name]);
    },
    300_000,
  );
});

describe('run 1: the earlier design failures and the builder cases, every departure with its terms', () => {
  const byName = (scenes: readonly CorpusScene[], name: string) =>
    scenes.find((scene) => scene.name === name)!;
  const cases: Readonly<Record<string, CorpusScene>> = {
    s3b: byName(families.K, 'facts s3b insert at the head of a list'),
    S6: byName(families.otherFamily, 'S6 two list objects swap places before a trailing sibling'),
    s2c: byName(families.K, 'facts s2c branch closes to terminal and reopens'),
    R1: createRuleReadingScenes().R1,
  };
  it.each(Object.keys(cases))('%s', async (key) => {
    const { solves } = await observeAskedClose(cases[key]);
    const observed = solves.map(({ label, solve }) => ({
      label,
      departedBy: solve.departedBy,
      departures: solve.departures,
      differences: solve.differences,
    }));
    dumpObserved(`case ${key}`, observed);
    expect(observed).toEqual(ASKED_PINS.cases[key]);
  });
});

describe('run 3: the slot lookups of prover scenes 5c and 6 (rule reading R4), per Solve', () => {
  it.each(['5c', '6'])('prover %s', async (key) => {
    const { solves } = await observeAskedClose(prover[key].scene);
    const observed = solves.map(({ label, solve }) => ({ label, lookups: solve.lookups }));
    dumpObserved(`lookups ${key}`, observed);
    expect(observed).toEqual(ASKED_PINS.lookups[key]);
  });
});
