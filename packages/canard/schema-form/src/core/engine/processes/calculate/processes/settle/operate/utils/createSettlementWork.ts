import type { SettlementWork } from '../../../../structures/state/types/settlementWork';
import { OccurrenceHeap } from '../../utils/lists/OccurrenceHeap';
import { OccurrenceList } from '../../utils/lists/OccurrenceList';
import { OccurrenceMap } from '../../utils/lists/OccurrenceMap';
import { keepEmpty } from './createInputRecord/keepEmpty';

/**
 * Create the empty queues and notes a settlement works through.
 * @param rank - The rank of every occurrence, which orders the conditions to decide.
 * @param former - The work of the last input, whose empty collections go on (`keepEmpty`).
 * @returns The work of a form at rest.
 */
export function createSettlementWork(
  rank: number[],
  former?: SettlementWork,
): SettlementWork {
  return {
    heap: new OccurrenceHeap(rank),
    ruleQueue: keepEmpty(former?.ruleQueue, OccurrenceList),
    handlerQueue: keepEmpty(former?.handlerQueue, OccurrenceList),
    reaches: keepEmpty(former?.reaches, Map),
    overlong: keepEmpty(former?.overlong, Set),
    ended: keepEmpty(former?.ended, Set),
    flagQueue: keepEmpty(former?.flagQueue, OccurrenceList),
    publishQueue: keepEmpty(former?.publishQueue, OccurrenceList),
    changedPlaces: keepEmpty(former?.changedPlaces, Map),
    cellQueue: keepEmpty(former?.cellQueue, OccurrenceList),
    newlyRead: keepEmpty(former?.newlyRead, OccurrenceList),
    layoutQueue: keepEmpty(former?.layoutQueue, OccurrenceList),
    deep: keepEmpty(former?.deep, OccurrenceList),
    grownLevels: keepEmpty(former?.grownLevels, Map),
    grownCount: 0,
    selected: keepEmpty(former?.selected, OccurrenceMap),
    entering: keepEmpty(former?.entering, OccurrenceList),
    carried: keepEmpty(former?.carried, Map),
    formerSlots: keepEmpty(former?.formerSlots, Map),
    parked: keepEmpty(former?.parked, Map),
    cut: keepEmpty(former?.cut, OccurrenceMap),
    cutByList: keepEmpty(former?.cutByList, Set),
    severed: keepEmpty(former?.severed, OccurrenceList),
    loaded: keepEmpty(former?.loaded, OccurrenceList),
    rows: keepEmpty(former?.rows, OccurrenceList),
    arrivals: keepEmpty(former?.arrivals, OccurrenceMap),
    coveredEntries: keepEmpty(former?.coveredEntries, Map),
    insertedItem: undefined,
    closedNames: keepEmpty(former?.closedNames, Set),
    closedRows: keepEmpty(former?.closedRows, Map),
    refusedDefaults: keepEmpty(former?.refusedDefaults, Map),
    heldRecords: keepEmpty(former?.heldRecords, Map),
    restless: [],
    restlessHandlers: [],
    compared: undefined,
    waves: 0,
    exceeded: undefined,
  };
}
