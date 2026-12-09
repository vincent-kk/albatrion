// Design 3 section 4 scene 5: the call sequence of flags and predicates. Three `visible` flags
// authored c, a, b, one flag the owner o declares for m through `controls.fields`, and one
// `resetInteraction` at r each call @.probe(k); the sequence is recorded on the load, on an
// unrelated write and on a context change. It also gives the owner the numbers for point g.
// Under decisions.md "Flags are computed only when what they read changed": every flag
// reads only the context, so the unrelated write calls none and records no host.
import { expect, it, vi } from 'vitest';

import { observeCalls } from './fixtures/calls/observeCalls';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

it('evaluates the flags only in the Solves whose context changed, in host rank order, and the predicate once per commit', async () => {
  const observed = await observeCalls();
  expect(observed.sequence).toEqual([
    'step load',
    'operation load',
    'solve',
    3,
    1,
    2,
    4,
    'hosts /c,/a,/b,/o',
    9,
    'step 1 /u <- "unrelated"',
    'operation write',
    'solve',
    'hosts ',
    9,
    'step 2 context change',
    'operation context',
    'solve',
    3,
    1,
    2,
    4,
    'hosts /c,/a,/b,/o',
    9,
  ]);
  expect(observed.isRankOrder).toEqual([true, true, true]);
});
