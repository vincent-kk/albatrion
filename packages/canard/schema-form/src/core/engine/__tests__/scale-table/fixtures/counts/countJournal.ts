// Installed by Vitest in the test worker before the source fixture loads; the module mocks below
// count only while measureScenario has armed `measurement.current`.
import { vi } from 'vitest';

import { measurement } from './counts';

/**
 * Computed occurrences of the measured operation, summed over its solved Solves. The test that
 * imports this module resets both before each measurement.
 */
export const journalCounts = {
  /** Pointers each solved Solve's journal names as computed. */
  journalledOccurrences: 0,
  /** Distinct pointers bound by `bindProjectedSchema` in each solved Solve: the probe's record. */
  recordedOccurrences: 0,
  /** Solved Solves of the measured operation. */
  solvedSolves: 0,
  /** Largest journal of a single solved Solve. */
  largestJournal: 0,
  /** Calls of the row directory's publication record, each reading the predecessor directory. */
  directoryJournalVisits: 0,
  /** Entered and moved pointers each solved Solve's journal names. */
  directoryRecords: 0,
};

/** Pointers bound since the innermost running Solve started. */
let bound: Set<string> | undefined;

vi.mock('../../../../settle/solve', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../settle/solve')>();
  const solve: typeof actual.solve = (input) => {
    if (!measurement.current) return actual.solve(input);
    const outer = bound;
    const pointers = new Set<string>();
    bound = pointers;
    try {
      const result = actual.solve(input);
      if (result.kind === 'solved') {
        const size = result.journal?.computed.size ?? 0;
        journalCounts.journalledOccurrences += size;
        journalCounts.solvedSolves++;
        journalCounts.largestJournal = Math.max(
          journalCounts.largestJournal,
          size,
        );
        journalCounts.recordedOccurrences += pointers.size;
        journalCounts.directoryRecords +=
          (result.journal?.entered.size ?? 0) +
          (result.journal?.moved.size ?? 0);
      }
      return result;
    } finally {
      bound = outer;
    }
  };
  return { ...actual, solve };
});

vi.mock(
  '../../../../settle/solve/utils/projection/utils/bindProjectedSchema',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/utils/bindProjectedSchema')
      >();
    const bindProjectedSchema: typeof actual.bindProjectedSchema = (
      ...args
    ) => {
      const projected = actual.bindProjectedSchema(...args);
      bound?.add(projected.pointer);
      return projected;
    };
    return { ...actual, bindProjectedSchema };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/journalPublication',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/candidate/rows/journalPublication')
      >();
    const journalPublication: typeof actual.journalPublication = (...args) => {
      if (measurement.current) journalCounts.directoryJournalVisits++;
      return actual.journalPublication(...args);
    };
    return { ...actual, journalPublication };
  },
);
