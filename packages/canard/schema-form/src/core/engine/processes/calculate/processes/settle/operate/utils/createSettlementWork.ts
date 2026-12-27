import { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { SettlementWork } from '../../../../structures/state/types/settlementWork';

/**
 * Create the empty queues and notes a settlement works through.
 * @param rank - The rank of every occurrence, which orders the conditions to decide.
 * @returns The work of a form at rest.
 */
export function createSettlementWork(rank: number[]): SettlementWork {
  return {
    heap: new RankedIndexHeap(rank),
    ruleQueue: [],
    handlerQueue: new Set(),
    retries: new Set(),
    reaches: new Map(),
    overlong: new Set(),
    ended: new Set(),
    flagQueue: new Set(),
    publishQueue: new Set(),
    cellQueue: new Set(),
    newlyRead: [],
    layoutQueue: new Set(),
    selected: new Map(),
    entering: new Set(),
    carried: new Set(),
    parked: new Map(),
    loaded: new Set(),
    rows: new Set(),
    arrivals: new Map(),
    coveredEntries: new Map(),
    insertedItem: undefined,
    refusedDefaults: new Map(),
    heldRecords: new Map(),
    writtenExtents: new Map(),
    restless: [],
    restlessHandlers: [],
    compared: undefined,
    waves: 0,
    exceeded: undefined,
  };
}
