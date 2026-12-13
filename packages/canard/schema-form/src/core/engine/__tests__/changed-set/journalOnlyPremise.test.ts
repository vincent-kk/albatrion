// The premise pin restricted to the journal alone (no emitters, no terminal hosts, no side inputs)
// over K, N1 to N9, S1 to S10 (with S4b), M3 and P13, with judge W's comparison in every Solve.
// Every change outside is classed alpha, beta, a flag change or OTHER (observeJournalOnly); this is
// also the designer's refutation scene 2 (emitters are alpha and beta).
import { describe, expect, it, vi } from 'vitest';

import { JOURNAL_ONLY_FACTS } from './fixtures/claims/journalOnlyPins';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('the journal-only premise pin', () => {

  it('confirms the claim (designer scene 2, emitters are alpha and beta): with emitters, terminal hosts and side inputs removed, nothing is outside, flag changes included', () => {
    const { totals, outside } = JOURNAL_ONLY_FACTS.journalOnly as {
      totals: Record<string, number>;
      outside: string[];
    };
    expect(totals).toEqual({ heldSolves: 252, changed: 870, alpha: 0, beta: 0, flags: 0, other: 0 });
    expect(outside).toEqual([]);
  });
});
