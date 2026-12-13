// Design design-s3-kept-and-close.md, run BEFORE it is built: present(l) of its section 1 computed in
// the test from P, J and this Solve's published tree, against judge W's frozen full walk in every
// Solve with a preceding view (X1), with theorem U, the parent member (C) and the departure roots of
// slice S-b (R-b1) read in the same Solves. Every count is pinned whole in PRESENCE_PINS; a pin that
// records a refutation says so in its title.
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { type PresenceStart, type PublishedTrees, keepPublishedTree, readPresenceStart, readSolvePresence } from './fixtures/claims/observePresence';
import { PRESENCE_PINS } from './fixtures/claims/presencePins';
import {
  disarmFullWalkProbe,
  fullWalkProbe,
} from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { type FamilyPresence, emptyFamily, addSolve } from './fixtures/presenceByTree.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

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
  const trees: PublishedTrees = {};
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

describe('X1, U, C and R-b1: presence by the published tree against the frozen full walk', () => {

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
