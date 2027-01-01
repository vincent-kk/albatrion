import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { InputRecord } from '../../../../structures/state/types/inputRecord';
import type { State } from '../../../../structures/state/types/state';
import { keepEmpty } from './createInputRecord/keepEmpty';
import { createSettlementWork } from './createSettlementWork';

/**
 * Create the record an input starts with, every member of it.
 * @param former - The form: its ranks order the conditions to decide, and what the last input left empty goes on (`keepEmpty`).
 * @returns The empty record.
 */
export function createInputRecord(
  former: Pick<State, 'rank'> & Partial<InputRecord>,
): InputRecord {
  const { rank, repairedTwins } = former;
  return {
    reportSources: undefined,
    inputReports: undefined,
    refusedWrites: undefined,
    injections: undefined,
    readingCandidates: keepEmpty(former.readingCandidates, Set),
    selectedFailures: undefined,
    ruleFailures: undefined,
    gateFailures: undefined,
    hasRefusedInput: false,
    previousOriginals: undefined,
    touchedSlots: [],
    formerSources: [],
    work: createSettlementWork(rank, former.work),
    rebinds: keepEmpty(former.rebinds, Set),
    flippedOccurrences: [],
    retiredInstances: [],
    changedOccurrences: [],
    repairedTwins: {
      twin: keepEmpty(repairedTwins?.twin, Set),
      solvedTwin: keepEmpty(repairedTwins?.solvedTwin, Set),
    },
    replacedOutputs: keepEmpty(former.replacedOutputs, Map),
    lastNotify: EMPTY_LIST,
  };
}
