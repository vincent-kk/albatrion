import { expect, it } from 'vitest';

import './fixtures/counts/countCommitWork';
import './fixtures/counts/countDeliveryWork';
import './fixtures/counts/countGraphWork';
import './fixtures/counts/countProjectionWork';
import './fixtures/counts/countPublicationWork';
import './fixtures/counts/countScheduleWork';
import './fixtures/counts/countSolverWork';
import { type OrderTermCounts, createOrderTermCounts, orderTerms } from './fixtures/counts/orderTerms';
import { measureScenario } from './fixtures/measureScenario';
import { scenarios } from './fixtures/scenarios/scenarios';

/**
 * Measure the order terms of one scenario.
 * @param name - Scale-table scenario
 * @param size - Its width
 * @param trackEdits - Track copy bounds for editors opened from shared roots
 * @returns The counts of the measured operation.
 * @throws Error when the measurement exceeds the time cap.
 */
function measureOrderTerms(name: keyof typeof scenarios, size: number, trackEdits = false): OrderTermCounts {
  const terms = createOrderTermCounts();
  if (trackEdits) terms.directoryEditBounds = [];
  orderTerms.current = terms;
  try {
    if (measureScenario(scenarios[name](size)) === 'over the time cap') throw new Error(`${name} at ${size} is over the time cap`);
  } finally {
    orderTerms.current = undefined;
  }
  return terms;
}

// A sequence seal builds from empty. Its editor reaches allocation without copying an earlier owner's nodes.
it('reaches every order-term probe on the scenarios that pay each term', () => {
  for (const size of [64, 256]) {
    const loadDefaults = measureOrderTerms('load-defaults', size);
    expect(loadDefaults.viewRankWalks, `load-defaults at ${size}: view rank walks`).toBeGreaterThan(0);
    expect(measureOrderTerms('subtree-reset', size).directoryNodeAllocations, `subtree-reset at ${size}: directory node allocations`)
      .toBeGreaterThan(0);
    const leafWrite = measureOrderTerms('leaf-write', size);
    expect(leafWrite.orderFinishes, `leaf-write at ${size}: order finishes`).toBeGreaterThan(0);
    expect(leafWrite.sameOrderFinishes, `leaf-write at ${size}: same-order finishes`).toBeLessThanOrEqual(leafWrite.orderFinishes);
  }
}, 470_000);

it.each([[64, 2], [256, 2], [1_024, 3], [4_096, 3]])(
  'limits directory copies per published record and read hops per lookup for subtree reset at %i',
  (size, hopLimit) => {
    const terms = createOrderTermCounts();
    orderTerms.current = terms;
    try {
      const work = measureScenario(scenarios['subtree-reset'](size));
      if (work === 'over the time cap') throw new Error(`subtree-reset at ${size} is over the time cap`);
      const records = work.publicationFieldVisits;
      const row = {
        size, records, ...terms,
        copiesPerRecord: terms.directoryNodeCopies / records,
        hopsPerLookup: terms.directoryReadHops / terms.directoryLookups,
      };
      const details = JSON.stringify(row);
      console.info('DIRECTORY_WORK', details);
      expect(records, details).toBeGreaterThan(0);
      expect(terms.directoryNodeAllocations, details).toBeGreaterThan(0);
      expect(terms.directoryNodeCopies, details).toBe(0);
      expect(terms.directoryLookups, details).toBeGreaterThan(0);
      expect.soft(row.copiesPerRecord, details).toBeLessThanOrEqual(1);
      expect.soft(row.hopsPerLookup, details).toBeLessThanOrEqual(hopLimit);
    } finally {
      orderTerms.current = undefined;
    }
  },
  120_000,
);

it('copies only the shared paths reached by a commit edit on a mounted form', () => {
  const terms = measureOrderTerms('commit', 64, true);
  const edits = terms.directoryEditBounds ?? [];
  console.info('DIRECTORY_SHARED_COMMIT', JSON.stringify(edits));
  expect(terms.directoryNodeCopies).toBeGreaterThan(0);
  expect(edits.reduce((total, edit) => total + edit.copies, 0)).toBe(terms.directoryNodeCopies);
  for (const { copies, changedKeys, maxHops, previousNodes } of edits) {
    expect(maxHops).toBeLessThanOrEqual(7);
    expect(copies).toBeLessThanOrEqual(changedKeys * maxHops);
    expect(copies).toBeLessThanOrEqual(previousNodes);
  }
}, 120_000);
