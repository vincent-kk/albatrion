import { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { MountServices } from '../../../../structures/contract/types/graphInput';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { State } from '../../../../structures/state/types/state';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { Instrument } from '../../../../structures/state/types/instrument';
import { activate } from '../../utils/instances/activate';
import { instantiate } from '../../utils/instances/instantiate';
import { truncateJournal } from '../../utils/journal/truncateJournal';
import { relive } from '../../utils/presence/relive';

/**
 * Create the state before a form's first operation (MODEL 245, 289): no field is live in it and the store is empty;
 * the root instance is allocated with every formula, flag and gate queued, the context installed, and the root's
 * liveness decided at operation 0, so each live field's flip is judged against that empty baseline and appears in the
 * first operation, whatever its kind (`appearAgainstBaseline`). What it queues waits in `pending`, so the first
 * operation queues each occurrence once. Runs no operation and publishes nothing.
 * @param graph - A finalized graph (`finalize` has run on it).
 * @param context - The context values by context name; a name left out reads `undefined`.
 * @param instrument - Check counters a differential script reads; absent in normal use (no counter on the path).
 * @param guard - The mount's optional validator condition service.
 * @returns The form before its first operation.
 */
export function allocateState(
  graph: Graph,
  context: Readonly<Record<string, unknown>> | undefined,
  instrument?: Instrument,
  guard?: MountServices['guard'],
): State {
  const rank: number[] = [];
  const state: State = {
    graph, instrument, guard, markSource: graph.markSource!,
    diagnosticOutputs: undefined, firstSolveCheckpoint: undefined, restoredArrays: undefined,
    recursiveInputRefusal: undefined, injections: undefined, inputReports: undefined, reportSources: undefined,
    template: [], local: [], instanceMap: [], rank, selectionAt: new Array(graph.count),
    placeChild: graph.placeChild!.slice(), readView: graph.readView!.slice(),
    installValue: graph.installValue!.slice(), readAccepted: graph.readAccepted!.slice(),
    acceptAt: graph.accept.slice(), formulaAt: graph.formula.slice(),
    parent: [], depth: [],
    kind: [], slot: [], holder: [],
    stored: [], solved: [], published: [],
    live: [], changedAt: [], queuedAt: [], builtAt: [], listedAt: [],
    forcedAt: [], appearedAt: [], markedAt: [],
    listeners: [],
    items: [], members: [], itemsAt: [],
    extReaders: [], watch: [],
    chain: [], rebindLevel: [],
    key: [], loopRunAt: [], verifiedAt: [],
    flipOp: [], baseFlipAt: [], wasLive: [], inLAt: [],
    original: [], seenValue: [], seenLive: [],
    touchedAt: [], firedCount: [], firedOp: [],
    initialHeld: [], sourceAt: [],
    gen: [], pos: [],
    extrasSrc: [], extrasList: [],
    holderOp: [], holderEntry: [],
    twin: [],
    rebinds: [],
    pending: [],
    error: null,
    baselineOp: 0,
    flipped: [], solveFlips: [],
    installMark: 0,
    loadData: undefined,
    previousOriginals: undefined,
    vacated: [],
    clearing: false, manual: false, unsetOnInactive: false,
    journalKind: [], journalColumn: [], journalAt: [], journalBefore: [], journalUndo: [],
    ruleTouched: [],
    layer: 0,
    protectedSlots: new Set<number>(),
    revision: 0, operation: 0,
    loading: false,
    heap: new RankedIndexHeap(rank), changed: [], appeared: [],
    supplied: new Set<number>(),
    buckets: [], childOccurrences: [],
    sourceTouched: [], sourceBefore: [],
    lastNotify: EMPTY_LIST,
    committedFlips: undefined, departureCallbacks: undefined,
    readingCandidates: graph.contractGates ? new Set() : undefined,
    exitAtBase: graph.contractGates ? new Map() : undefined,
    selectedFailures: undefined,
    detachedRules: graph.contractGates ? new Set() : undefined,
    selectionTopoAt: undefined, loadInitial: graph.contractGates ? new Map() : undefined,
    gateFailures: undefined,
    freeRanges: new Map<Graph, number[]>(),
    retiredNow: [],
    bareCopies: new WeakMap(),
    asides: [], diagnostic: false, refusedInput: false, verbRefusal: null,
  };
  for (const [local, plan] of graph.selections ?? []) state.selectionAt[local] = plan;
  const map = instantiate(state, graph, null, -1, 0);
  for (const [name, slot] of graph.contextSlots)
    state.stored[slot] = state.solved[slot] = context?.[name];
  activate(state, graph, map);
  relive(state, 0);
  state.pending.push(...state.heap.toArray());
  state.heap.clear();
  truncateJournal(state, 0, 0);
  return state;
}
