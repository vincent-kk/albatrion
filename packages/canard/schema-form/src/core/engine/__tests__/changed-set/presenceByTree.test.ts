// Design design-s3-kept-and-close.md, run BEFORE it is built: present(l) of its section 1 computed in
// the test from P, J and this Solve's published tree, against judge W's frozen full walk in every
// Solve with a preceding view (X1), with theorem U, the parent member (C) and the departure roots of
// slice S-b (R-b1) read in the same Solves. Every count is pinned whole in PRESENCE_PINS; a pin that
// records a refutation says so in its title.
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
  type PresenceSolve,
  type PresenceStart,
  type PublishedTrees,
  keepPublishedTree,
  observePresence,
  readPresenceStart,
  readSolvePresence,
} from './fixtures/claims/observePresence';
import { PRESENCE_PINS } from './fixtures/claims/presencePins';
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
interface FamilyPresence {
  solves: number;
  asked: number;
  differences: string[];
  departures: number;
  w: string[];
  /** Theorem U by object identity: `unnamed` counts replaced or new objects J.computed does not name at the view's start. */
  theorem: {
    compared: number;
    replaced: number;
    added: number;
    unnamed: number;
    noTree: number;
  };
  /** The same count against J.computed when both walks have returned. */
  unnamedAtEnd: number;
  /** Of those named at start, the ones whose liveness or public children differ from P's occurrence. */
  unnamedChanged: string[];
  parents: { checked: number; exceptions: string[]; noTree: number };
  departureRoots: Record<string, string[]>;
  presenceLookups: { max: number; total: number };
}

const emptyFamily = (): FamilyPresence => ({
  solves: 0,
  asked: 0,
  differences: [],
  departures: 0,
  w: [],
  theorem: { compared: 0, replaced: 0, added: 0, unnamed: 0, noTree: 0 },
  unnamedAtEnd: 0,
  unnamedChanged: [],
  parents: { checked: 0, exceptions: [], noTree: 0 },
  departureRoots: {},
  presenceLookups: { max: 0, total: 0 },
});

/** Add one Solve's record to a family total, naming each listed case by scene and Solve. */
function addSolve(
  totals: FamilyPresence,
  where: string,
  { presence }: Pick<PresenceSolve, 'presence'>,
): void {
  totals.solves++;
  totals.asked += presence.asked;
  totals.departures += presence.departures.length;
  for (const line of presence.differences)
    totals.differences.push(`${where} ${line}`);
  if (presence.theorem === 'no P tree') totals.theorem.noTree++;
  else {
    totals.theorem.compared += presence.theorem.compared;
    totals.theorem.replaced += presence.theorem.replaced;
    totals.theorem.added += presence.theorem.added;
    totals.theorem.unnamed += presence.theorem.unnamed.length;
    for (const line of presence.theorem.unnamedChanged)
      totals.unnamedChanged.push(`${where} ${line}`);
  }
  if (presence.theoremAtEnd !== 'no P tree')
    totals.unnamedAtEnd += presence.theoremAtEnd.unnamed.length;
  if (presence.parents === 'no P tree') totals.parents.noTree++;
  else {
    totals.parents.checked += presence.parents.checked;
    for (const line of presence.parents.exceptions)
      totals.parents.exceptions.push(`${where} ${line}`);
  }
  for (const line of presence.departureRoots) {
    const rule = line.replace(/^#\d+ \S* /, '').replace(/:.*$/, '');
    (totals.departureRoots[rule] ??= []).push(`${where} ${line}`);
  }
  totals.presenceLookups.max = Math.max(
    totals.presenceLookups.max,
    presence.presenceLookups,
  );
  totals.presenceLookups.total += presence.presenceLookups;
}

/** Run scenes with W and total their presence records; W's differences are recorded, not asserted. */
async function observeFamily(scenes: readonly CorpusScene[]): Promise<{
  totals: FamilyPresence;
  byScene: Record<string, PresenceSolve[]>;
}> {
  const totals = emptyFamily();
  const byScene: Record<string, PresenceSolve[]> = {};
  for (const scene of scenes) {
    const { solves, differences } = await observePresence(scene);
    for (const line of differences) totals.w.push(`${scene.name} ${line}`);
    byScene[scene.name] = solves;
    for (const solve of solves)
      addSolve(totals, `${scene.name} ${solve.label}`, solve);
  }
  return { totals, byScene };
}

/** Per Solve with a preceding view, in Solve order, each column as space-separated integers. */
interface ScaleColumns {
  /** Solve numbers; the measured operation's are marked with a trailing `m`. */
  solves: string;
  presenceLookups: string;
  pathLookups: string;
  reached: string;
  occurrences: string;
  allChildrenRouted: string;
}

/** One scale scenario at one size, with the frozen walk: totals and the per-Solve columns. */
function observeScale(
  name: string,
  size: number,
): { totals: FamilyPresence; perSolve: ScaleColumns } {
  const totals = emptyFamily();
  const columns: Record<keyof ScaleColumns, string[]> = {
    solves: [],
    presenceLookups: [],
    pathLookups: [],
    reached: [],
    occurrences: [],
    allChildrenRouted: [],
  };
  const trees: PublishedTrees = new WeakMap();
  let start: PresenceStart = {
    named: new Set(),
    provisional: new Map(),
    computed: new Set(),
  };
  let solve = 0;
  let isMeasuring = false;
  fullWalkProbe.onViewStart = (call) => {
    start = readPresenceStart(call);
  };
  fullWalkProbe.onView = (call) => {
    solve++;
    const presence = readSolvePresence(call, start, trees);
    keepPublishedTree(call, trees);
    if (!presence) return;
    addSolve(totals, `scale ${name} ${size} solve ${solve}`, { presence });
    columns.solves.push(`${solve}${isMeasuring ? 'm' : ''}`);
    columns.presenceLookups.push(String(presence.presenceLookups));
    columns.pathLookups.push(String(presence.pathLookups));
    columns.reached.push(String(presence.reached));
    columns.occurrences.push(String(presence.occurrences));
    columns.allChildrenRouted.push(String(presence.allChildrenRouted));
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
  const perSolve: ScaleColumns = {
    solves: columns.solves.join(' '),
    presenceLookups: columns.presenceLookups.join(' '),
    pathLookups: columns.pathLookups.join(' '),
    reached: columns.reached.join(' '),
    occurrences: columns.occurrences.join(' '),
    allChildrenRouted: columns.allChildrenRouted.join(' '),
  };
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
};

describe('X1, U, C and R-b1: presence by the published tree against the frozen full walk', () => {
  it.each(
    Object.keys(families).map((family) => [
      family,
      family === 'K' || family === 'otherFamily'
        ? 'refutes lists at a front removal of a list, and U by object identity'
        : 'refutes U by object identity',
    ]),
  )('family %s: %s', async (family) => {
    const { totals } = await observeFamily(families[family]);
    dumpObserved(`family ${family}`, totals);
    expect(totals).toEqual(PRESENCE_PINS.families[family]);
  });

  it.each(Object.keys(scenarios))(
    'scale %s at 64, 256 and 1,024 (refutes U by object identity where a Solve has a preceding view)',
    (name) => {
      const observed: Record<
        number,
        { totals: FamilyPresence; perSolve: ScaleColumns }
      > = {};
      for (const size of [64, 256, 1024])
        observed[size] = observeScale(name, size);
      dumpObserved(`scale ${name}`, observed);
      expect(observed).toEqual(PRESENCE_PINS.scale[name]);
    },
    300_000,
  );
});

describe('X1: the two cases the builder found', () => {
  const s2c = families.K.find(
    ({ name }) => name === 'facts s2c branch closes to terminal and reopens',
  )!;
  const r1 = createRuleReadingScenes().R1;
  it.each([
    ['s2c', s2c],
    ['R1', r1],
  ] as const)(
    '%s: every departure with present and the rule that decided it',
    async (key, scene) => {
      const { solves } = await observePresence(scene);
      const departures = solves.flatMap(({ label, presence }) =>
        presence.departures.map((line) => `${label} ${line}`),
      );
      dumpObserved(`builder ${key}`, departures);
      expect(departures).toEqual(PRESENCE_PINS.builder[key]);
    },
  );
});

describe('X2 to X6: the design section 8 scenes, product and present against the frozen full walk', () => {
  const scenes = createPresenceScenes();
  it.each(Object.keys(scenes))('%s', async (key) => {
    const { solves, views, differences } = await observePresence(scenes[key]);
    const record = {
      views,
      w: differences,
      solves: solves.map(({ label, presence }) => ({
        label,
        asked: presence.asked,
        differences: presence.differences,
        departures: presence.departures,
        departureRoots: presence.departureRoots,
        theorem:
          presence.theorem === 'no P tree'
            ? presence.theorem
            : { ...presence.theorem, unnamed: presence.theorem.unnamed.length },
        parents: presence.parents,
      })),
    };
    dumpObserved(`scene ${key}`, record);
    expect(record).toEqual(PRESENCE_PINS.scenes[key]);
  });
});
