// Design 4 section 4 slice 5: a Solve returns the journal of the occurrences it computed. In every
// solved Solve of corpus K the journal's computed part equals the probe's record of computed
// occurrences with a reopened container counted as computed, and its directory part equals the
// entered, departed and moved lifetimes read from the predecessor view and the solved view.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import {
  type JournalRecordObservation,
  observeJournalRecord,
} from './fixtures/journal/observeJournalRecord';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

const corpus = createCorpus();
const observations: JournalRecordObservation[] = [];

describe('the journal equals the probe record in every solved Solve', () => {
  for (const scene of corpus)
    it(`journals exactly the computed occurrences and directory changes in ${scene.name}`, async () => {
      const observed = await observeJournalRecord(scene);
      observations.push(observed);
      expect(observed.computedMismatches).toEqual([]);
      expect(observed.directoryMismatches).toEqual([]);
      expect(observed.solves).toBeGreaterThan(0);
    });
});

it('compares every solved Solve of corpus K', () => {
  expect(observations).toHaveLength(corpus.length);
  const total = (key: 'solves' | 'recorded' | 'directorySolves') =>
    observations.reduce((sum, observed) => sum + observed[key], 0);
  expect({
    solves: total('solves'),
    recorded: total('recorded'),
    directorySolves: total('directorySolves'),
  }).toEqual({ solves: 250, recorded: 3_885, directorySolves: 207 });
});
