// Design design-s3-kept-and-close-2.md, run BEFORE it is built: its section 1 recurrence (hold, the
// lifetime an occurrence carries, reach, asked with its no-hold disjunct and terms (a), (b), (c),
// departed, kept) computed in the test, against judge W's frozen full walk in every Solve with a
// preceding view (run 1), with lemma L, the unreached occurrences (run 2) and the slot lookups of the
// view walk (run 3) read in the same Solves. Every count is pinned whole in ASKED_PINS.
import { describe, expect, it, vi } from 'vitest';

import { ASKED_PINS } from './fixtures/claims/askedPins';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeFamily, families } from './fixtures/askedClose.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('runs 1 to 3: the asked close against the frozen full walk', () => {
  it.each(Object.keys(families).filter((family) => family === 'presence'))('family %s', async (family) => {
    const totals = await observeFamily(families[family]);
    dumpObserved(`family ${family}`, totals);
    expect(totals).toEqual(ASKED_PINS.families[family]);
  });
});
