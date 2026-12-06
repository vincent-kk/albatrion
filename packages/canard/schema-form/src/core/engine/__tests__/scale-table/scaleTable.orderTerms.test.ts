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
 * @returns The counts of the measured operation.
 * @throws Error when the measurement exceeds the time cap.
 */
function measureOrderTerms(name: keyof typeof scenarios, size: number): OrderTermCounts {
  const terms = createOrderTermCounts();
  orderTerms.current = terms;
  try {
    if (measureScenario(scenarios[name](size)) === 'over the time cap') throw new Error(`${name} at ${size} is over the time cap`);
  } finally {
    orderTerms.current = undefined;
  }
  return terms;
}

// The counters are recorded here and reach their anchors; each product slice of the remaining order
// terms asserts its own counter's bound, so no bound is asserted yet.
it('reaches every order-term probe on the scenarios that pay each term', () => {
  for (const size of [64, 256]) {
    const loadDefaults = measureOrderTerms('load-defaults', size);
    expect(loadDefaults.viewRankWalks, `load-defaults at ${size}: view rank walks`).toBeGreaterThan(0);
    expect(measureOrderTerms('subtree-reset', size).directoryNodeCopies, `subtree-reset at ${size}: directory node copies`)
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
      expect(terms.directoryLookups, details).toBeGreaterThan(0);
      expect.soft(row.copiesPerRecord, details).toBeLessThanOrEqual(1);
      expect.soft(row.hopsPerLookup, details).toBeLessThanOrEqual(hopLimit);
    } finally {
      orderTerms.current = undefined;
    }
  },
  120_000,
);
