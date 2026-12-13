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
import { armStaleSlots, readStaleSlots } from './fixtures/claims/observeStaleSlots';
import { STALE_SLOT_PINS } from './fixtures/claims/staleSlotPins';
import { compareViewSnapshots } from './fixtures/fullWalk/compareViewSnapshots';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { readWalkSnapshots } from './fixtures/fullWalk/readWalkSnapshots';
import { type FamilyStale, emptyFamily, addSolve } from './fixtures/staleSlotAnswers.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(async () => {
  await import('./fixtures/fullWalk/installFullWalkProbe');
  await import('./fixtures/claims/installStaleSlotProbe');
});

describe('claim 1a: stale answers of the preceding bindings, and the premise of finding H1', () => {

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
