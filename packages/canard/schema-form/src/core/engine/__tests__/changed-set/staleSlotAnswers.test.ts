// Contract review of slice 6 S3b, claim 1 (finding H1), part 1a: the premise of "term (a) without
// its slot clause can retire a live lifetime". In every Solve with a preceding view, read before the
// product close runs: the (slot, lifetime) pairs where the preceding bindings answer a lifetime live
// in the opened directory whose held reading sits at another slot (a stale answer), which of them sit
// at a reached occurrence's slot, and which of those the pass did not publish (the premise). Run over
// corpus K, every scene family of the asked-close runs and the scale rows at 64 and 256, with judge W.
import { describe, expect, it, vi } from 'vitest';

import { observeStaleSlots } from './fixtures/claims/observeStaleSlots';
import { STALE_SLOT_PINS } from './fixtures/claims/staleSlotPins';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { emptyFamily, addSolve, families } from './fixtures/staleSlotAnswers.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(async () => {
  await import('./fixtures/fullWalk/installFullWalkProbe');
  await import('./fixtures/claims/installStaleSlotProbe');
});

describe('claim 1a: stale answers of the preceding bindings, and the premise of finding H1', () => {
  it.each(Object.keys(families).filter((family) => !['K', 'presence'].includes(family)))('family %s', async (family) => {
    const totals = emptyFamily();
    for (const scene of families[family]()) {
      const { solves, w } = await observeStaleSlots(scene);
      for (const line of w) totals.w.push(`${scene.name} ${line}`);
      for (const solve of solves) addSolve(totals, `${scene.name} ${solve.label}`, solve);
    }
    dumpObserved(`family ${family}`, totals);
    expect(totals).toEqual(STALE_SLOT_PINS.families[family]);
  });
});
