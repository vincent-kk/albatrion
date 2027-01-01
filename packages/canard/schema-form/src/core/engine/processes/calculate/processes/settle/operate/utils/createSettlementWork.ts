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
    overlongLists: keepEmpty(former?.overlongLists, Set),
    endedOccurrences: keepEmpty(former?.endedOccurrences, Set),
    flagQueue: keepEmpty(former?.flagQueue, OccurrenceList),
    publishQueue: keepEmpty(former?.publishQueue, OccurrenceList),
    changedPlaces: keepEmpty(former?.changedPlaces, Map),
    cellQueue: keepEmpty(former?.cellQueue, OccurrenceList),
    newlyReadContainers: keepEmpty(former?.newlyReadContainers, OccurrenceList),
    layoutQueue: keepEmpty(former?.layoutQueue, OccurrenceList),
    deepFields: keepEmpty(former?.deepFields, OccurrenceList),
    grownLevels: keepEmpty(former?.grownLevels, Map),
    grownCount: 0,
    selectedFacts: keepEmpty(former?.selectedFacts, OccurrenceMap),
    enteringFields: keepEmpty(former?.enteringFields, OccurrenceList),
    carriedMemories: keepEmpty(former?.carriedMemories, Map),
    formerSlots: keepEmpty(former?.formerSlots, Map),
    parkedValues: keepEmpty(former?.parkedValues, Map),
    freshObjects: undefined,
    cutContainers: keepEmpty(former?.cutContainers, OccurrenceMap),
    listCutContainers: keepEmpty(former?.listCutContainers, Set),
    severedFields: keepEmpty(former?.severedFields, OccurrenceList),
    loadedContainers: keepEmpty(former?.loadedContainers, OccurrenceList),
    rows: keepEmpty(former?.rows, OccurrenceList),
    arrivals: keepEmpty(former?.arrivals, OccurrenceMap),
    coveredEntries: keepEmpty(former?.coveredEntries, Map),
    insertedItem: undefined,
    closedNames: keepEmpty(former?.closedNames, Set),
    closedRows: keepEmpty(former?.closedRows, Map),
    refusedDefaults: keepEmpty(former?.refusedDefaults, Map),
    heldRecords: keepEmpty(former?.heldRecords, Map),
    restlessRules: [],
    restlessHandlers: [],
    comparedPairs: undefined,
    waves: 0,
    exceededLimit: undefined,
  };
}
