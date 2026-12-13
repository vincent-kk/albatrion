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
import { createAskedListeners } from './fixtures/claims/observeAskedClose';
import {
  disarmFullWalkProbe,
  fullWalkProbe,
} from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { type FamilyAsked, emptyFamily, addSolve } from './fixtures/askedClose.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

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

describe('runs 1 to 3: the asked close against the frozen full walk', () => {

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
