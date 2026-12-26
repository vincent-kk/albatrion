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
    turnedNulls: new Set(),
    readExtents: new Map(),
    flagQueue: new Set(),
    publishQueue: new Set(),
    cellQueue: new Set(),
    layoutQueue: new Set(),
    selected: new Map(),
    former: new Map(),
    entering: new Set(),
    carried: new Set(),
    parked: new Map(),
    loaded: [],
    received: new Set(),
    replaced: new Set(),
    rows: new Set(),
    arrivals: new Map(),
    retired: new Map(),
    insertedItem: undefined,
    refusedDefaults: new Map(),
    heldRecords: new Map(),
    writtenExtents: new Map(),
    restless: [],
    restlessHandlers: [],
    hasForgotten: false,
    compared: undefined,
    waves: 0,
    exceeded: undefined,
  };
}
