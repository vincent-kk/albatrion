import type { SettlementWork } from '../../../../structures/state/types/settlementWork';
import { OccurrenceHeap } from '../../utils/lists/OccurrenceHeap';
import { OccurrenceList } from '../../utils/lists/OccurrenceList';
import { OccurrenceMap } from '../../utils/lists/OccurrenceMap';

/**
 * Create the empty queues and notes a settlement works through.
 * @param rank - The rank of every occurrence, which orders the conditions to decide.
 * @returns The work of a form at rest.
 */
export function createSettlementWork(rank: number[]): SettlementWork {
  return {
    heap: new OccurrenceHeap(rank),
    ruleQueue: new OccurrenceList(),
    handlerQueue: new OccurrenceList(),
    reaches: new Map(),
    overlong: new Set(),
    ended: new Set(),
    flagQueue: new OccurrenceList(),
    publishQueue: new OccurrenceList(),
    changedPlaces: new Map(),
    cellQueue: new OccurrenceList(),
    newlyRead: new OccurrenceList(),
    layoutQueue: new OccurrenceList(),
    deep: new OccurrenceList(),
    grownLevels: new Map(),
    grownCount: 0,
    selected: new OccurrenceMap(),
    entering: new OccurrenceList(),
    carried: new Map(),
    formerSlots: new Map(),
    parked: new Map(),
    cut: new OccurrenceMap(),
    cutByList: new Set(),
    severed: new OccurrenceList(),
    loaded: new OccurrenceList(),
    rows: new OccurrenceList(),
    arrivals: new OccurrenceMap(),
    coveredEntries: new Map(),
    insertedItem: undefined,
    closedNames: new Set(),
    closedRows: new Map(),
    refusedDefaults: new Map(),
    heldRecords: new Map(),
    restless: [],
    restlessHandlers: [],
    compared: undefined,
    waves: 0,
    exceeded: undefined,
  };
}
