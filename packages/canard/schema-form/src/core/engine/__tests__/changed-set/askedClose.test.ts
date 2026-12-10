// Design design-s3-kept-and-close-2.md, run BEFORE it is built: its section 1 recurrence (hold, the
// lifetime an occurrence carries, reach, asked with its no-hold disjunct and terms (a), (b), (c),
// departed, kept) computed in the test, against judge W's frozen full walk in every Solve with a
// preceding view (run 1), with lemma L, the unreached occurrences (run 2) and the slot lookups of the
// view walk (run 3) read in the same Solves. Every count is pinned whole in ASKED_PINS.
import { describe, expect, it, vi } from 'vitest';

import { ASKED_PINS } from './fixtures/claims/askedPins';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { observeAskedClose } from './fixtures/claims/observeAskedClose';
import type { CorpusScene } from './fixtures/corpus/types';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeFamily, prover, families } from './fixtures/askedClose.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('runs 1 to 3: the asked close against the frozen full walk', () => {
  it.each(Object.keys(families).filter((family) => !['K', 'presence'].includes(family)))('family %s', async (family) => {
    const totals = await observeFamily(families[family]);
    dumpObserved(`family ${family}`, totals);
    expect(totals).toEqual(ASKED_PINS.families[family]);
  });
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
