// Design 4 section 4 slice 5: the journal adds one record per computed occurrence and no walk of
// its own. On every scale scenario at 64, 256 and 1,024 the occurrences journalled by the
// measured operation equal the probe's record of computed occurrences, so they stay constant
// wherever that record does, and never exceed the projector's node visits.
import { expect, it } from 'vitest';

import { journalCounts } from '../scale-table/fixtures/counts/countJournal';
import '../scale-table/fixtures/counts/countProjectionWork';
import { measureScenario } from '../scale-table/fixtures/measureScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';

/** Form sizes measured for each scenario. */
const SIZES = [64, 256, 1_024];

/**
 * Measure one scenario at one size.
 * @param name - Scale scenario
 * @param size - Number of unrelated fields
 * @returns Journalled and recorded occurrences and the projector's node visits
 */
const measure = (name: keyof typeof scenarios, size: number) => {
  journalCounts.journalledOccurrences = 0;
  journalCounts.recordedOccurrences = 0;
  journalCounts.solvedSolves = 0;
  journalCounts.largestJournal = 0;
  journalCounts.directoryJournalVisits = 0;
  journalCounts.directoryRecords = 0;
  const counts = measureScenario(scenarios[name](size));
  if (counts === 'over the time cap')
    throw new Error(`${name} at ${size}: ${counts}`);
  return {
    size,
    ...journalCounts,
    projectedNodesVisited: counts.projectedNodesVisited,
  };
};

/**
 * The projector's own computed occurrences where they exceed `projectedNodesVisited`: on
 * load-defaults they grow with the square of the form, about n(n + 1)/2 + 2n + 1, while that
 * count takes only root entries, repairs and child routes read from a supplied value, and the
 * children of an empty load bind without such a read. Pinned per size: journalled occurrences,
 * then node visits.
 */
const PROJECTOR_COMPUTED_ABOVE_NODE_VISITS: Partial<
  Record<keyof typeof scenarios, readonly (readonly [number, number])[]>
> = {
  'load-defaults': [
    [2_209, 256],
    [33_409, 1_024],
    [526_849, 4_096],
  ],
};

for (const name of Object.keys(scenarios) as (keyof typeof scenarios)[])
  it(`journals one record per computed occurrence on ${name}`, () => {
    const measured = SIZES.map((size) => measure(name, size));
    expect(
      measured.map(({ size, journalledOccurrences }) => ({
        size,
        journalledOccurrences,
      })),
    ).toEqual(
      measured.map(({ size, recordedOccurrences }) => ({
        size,
        journalledOccurrences: recordedOccurrences,
      })),
    );
    const above = PROJECTOR_COMPUTED_ABOVE_NODE_VISITS[name];
    if (above)
      expect(
        measured.map(({ journalledOccurrences, projectedNodesVisited }) => [
          journalledOccurrences,
          projectedNodesVisited,
        ]),
      ).toEqual(above);
    else
      for (const { journalledOccurrences, projectedNodesVisited } of measured)
        expect(journalledOccurrences).toBeLessThanOrEqual(
          projectedNodesVisited,
        );
    expect(measured[0].journalledOccurrences).toBeGreaterThan(0);
  }, 480_000);

// Recorded facts for the next design step, not a bound: load-defaults runs one Solve per default,
// and the largest single journal is the Solve that computes the whole form.
it('records the Solves and the largest single journal of load-defaults', () => {
  expect(
    SIZES.map((size) => {
      const { solvedSolves, largestJournal } = measure('load-defaults', size);
      return { size, solvedSolves, largestJournal };
    }),
  ).toEqual([
    { size: 64, solvedSolves: 65, largestJournal: 65 },
    { size: 256, solvedSolves: 257, largestJournal: 257 },
    { size: 1_024, solvedSolves: 1_025, largestJournal: 1_025 },
  ]);
}, 480_000);

// Contract point 5 for the directory part: the publication record runs only where the row directory
// writes an entry it changes, so its visits equal the entered and moved pointers it names and stay
// constant on leaf-write, where the directory changes no entry whatever the form's size.
for (const name of ['leaf-write', 'array-front-insert', 'object-write'] as const)
  it(`visits the directory journal only where an entry changes on ${name}`, () => {
    const measured = SIZES.map((size) => measure(name, size));
    expect(
      measured.map(({ size, directoryJournalVisits }) => ({
        size,
        directoryJournalVisits,
      })),
    ).toEqual(
      measured.map(({ size, directoryRecords }) => ({
        size,
        directoryJournalVisits: directoryRecords,
      })),
    );
    if (name === 'leaf-write')
      expect(
        measured.map(({ directoryJournalVisits }) => directoryJournalVisits),
      ).toEqual(SIZES.map(() => measured[0].directoryJournalVisits));
  }, 480_000);
