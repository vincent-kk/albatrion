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
    expect(loadDefaults.loadTypePositionReads, `load-defaults at ${size}: load type position reads`).toBeGreaterThan(0);
    expect(measureOrderTerms('subtree-reset', size).directoryNodeCopies, `subtree-reset at ${size}: directory node copies`)
      .toBeGreaterThan(0);
    const leafWrite = measureOrderTerms('leaf-write', size);
    expect(leafWrite.orderFinishes, `leaf-write at ${size}: order finishes`).toBeGreaterThan(0);
    expect(leafWrite.sameOrderFinishes, `leaf-write at ${size}: same-order finishes`).toBeLessThanOrEqual(leafWrite.orderFinishes);
  }
}, 470_000);
