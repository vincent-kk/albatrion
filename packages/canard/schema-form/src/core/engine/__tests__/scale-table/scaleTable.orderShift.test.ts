import { expect, it } from 'vitest';

import './fixtures/counts/countPublicationWork';
import { measureScenario } from './fixtures/measureScenario';
import { scenarios } from './fixtures/scenarios/scenarios';
import { scaleWidths } from './fixtures/scaleWidths';

it('forwards the shifted records of a front insert without writing their occurrences one by one', () => {
  for (const size of scaleWidths) {
    const counts = measureScenario(scenarios['array-front-insert'](size));
    if (counts === 'over the time cap') throw new Error(counts);
    expect(counts.shiftedOccurrenceWrites, `size ${size}`).toBe(0);
  }
}, 120_000);

it('builds a bounded number of sequence nodes per published record and channel on a subtree reset', () => {
  // Nine contributor sequences are sealed per Solve; visited positions are fresh leaves and forwarded
  // intervals are spliced, so the builds stay a constant per published record and channel.
  const channels = 9;
  for (const size of scaleWidths) {
    const counts = measureScenario(scenarios['subtree-reset'](size));
    if (counts === 'over the time cap') throw new Error(counts);
    expect(counts.sequenceNodeBuilds / counts.publicationFieldVisits / channels, `size ${size}`)
      .toBeLessThanOrEqual(2.2);
  }
}, 120_000);

it('reads contributor positions only for affected flags, forwarded prefix reads and interleaved keys', () => {
  // Neither scenario has a flag, reads a forwarded key during its traversal, or interleaves fresh and
  // forwarded occurrences of one key, so no position is read.
  for (const name of ['subtree-reset', 'array-front-insert'] as const)
    for (const size of scaleWidths) {
      const counts = measureScenario(scenarios[name](size));
      if (counts === 'over the time cap') throw new Error(counts);
      expect(counts.contributorPositionReads, `${name} at size ${size}`).toBe(0);
    }
}, 120_000);

it('reads the dropped handles of a one-leaf commit after mount only where finish seals from the predecessor', () => {
  // A version keeping fewer predecessor handles than it drops seals from its sequence and reads none
  // of them; one sealing from the predecessor reads exactly its dropped handles, which a one-leaf
  // commit fixes by the edited record, not by the form's width.
  const reads = scaleWidths.map((size) => {
    const counts = measureScenario(scenarios.commit(size));
    if (counts === 'over the time cap') throw new Error(counts);
    return counts.droppedHandleReads;
  });
  expect(reads).toEqual(reads.map(() => reads[0]));
}, 120_000);
