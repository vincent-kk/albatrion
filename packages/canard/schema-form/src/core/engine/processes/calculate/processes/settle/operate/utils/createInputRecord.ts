import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { InputRecord } from '../../../../structures/state/types/inputRecord';
import type { State } from '../../../../structures/state/types/state';
import { createSettlementWork } from './createSettlementWork';

/**
 * Create the record an input starts with, every member of it.
 * @param state - The form; its graph tells whether readings can change without an output, and its ranks order the
 *   conditions to decide.
 * @returns The empty record.
 */
export function createInputRecord({
  graph,
  rank,
}: Pick<State, 'graph' | 'rank'>): InputRecord {
  return {
    reportSources: undefined,
    inputReports: undefined,
    refusedWrites: undefined,
    injections: undefined,
    readingCandidates: graph.contractGates ? new Set() : undefined,
    selectedFailures: undefined,
    ruleFailures: undefined,
    gateFailures: undefined,
    refusedInput: false,
    previousOriginals: undefined,
    sourceTouched: [],
    sourceBefore: [],
    work: createSettlementWork(rank),
    rebinds: new Set(),
    flipped: [],
    committedFlips: undefined,
    retiredNow: [],
    changed: [],
    repairedTwins: { twin: new Set(), solvedTwin: new Set() },
    replacedOutputs: new Map(),
    lastNotify: EMPTY_LIST,
  };
}
