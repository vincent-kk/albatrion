import { EMPTY_LIST } from '../../../constants/empty';
import type { FormLevelState } from '../../../types/formLevelState';
import type { Graph } from '../../../types/graph';

/**
 * Allocate the state a form shares across its occurrences before the first operation.
 * @returns Fresh operation state, including the empty work lists, journal and caches.
 */
export function allocateFormLevelState(): FormLevelState {
  return {
    rebinds: [],
    pending: [],
    error: null,
    baselineOp: 0,
    flipped: [],
    solveFlips: [],
    installMark: 0,
    loadData: undefined,
    vacated: [],
    clearing: false,
    manual: false,
    batchDepth: 0,
    batchBefore: new Map<number, unknown>(),
    journalKind: [],
    journalColumn: [],
    journalAt: [],
    journalBefore: [],
    journalUndo: [],
    ruleTouched: [],
    layer: 0,
    protectedSlots: new Set<number>(),
    revision: 0,
    operation: 0,
    loading: false,
    heap: [],
    changed: [],
    appeared: [],
    supplied: new Set<number>(),
    buckets: [],
    kids: [],
    sourceTouched: [],
    sourceBefore: [],
    lastNotify: EMPTY_LIST,
    freeRanges: new Map<Graph, number[]>(),
    retiredNow: [],
    bareCopies: new WeakMap(),
    asides: [],
    diagnostic: false,
    refusedInput: false,
    verbRefusal: null,
  };
}
