import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { Graph } from '../../../../structures/graph/types/graph';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { Instrument } from '../../../../structures/state/types/instrument';
import type { Snapshot } from '../../../../structures/state/types/snapshot';
import type { State } from '../../../../structures/state/types/state';
import { activate } from '../../utils/instances/activate';
import { instantiate } from '../../utils/instances/instantiate';
import { clearJournal } from '../../utils/journal/clearJournal';
import { createSettlementWork } from './createSettlementWork';

/**
 * Create the state before a form's first operation: no field is live in it and the store is empty. The root instance is
 * allocated with every condition and presentation rule queued and the context installed. Runs no operation and
 * publishes nothing.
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
  const solved: unknown[] = [];
  const shared: Omit<State, 'snapshot'> = {
    graph,
    instrument,
    guard,
    markSource: graph.markSource!,
    injections: undefined,
    inputReports: undefined,
    refusedWrites: undefined,
    reportSources: undefined,
    template: [],
    local: [],
    instanceMap: [],
    rank,
    selectionAt: new Array(graph.count),
    placeChild: graph.placeChild!.slice(),
    installValue: graph.installValue!.slice(),
    readAccepted: graph.readAccepted!.slice(),
    acceptAt: graph.accept.slice(),
    formulaAt: graph.formula.slice(),
    parent: [],
    depth: [],
    kind: [],
    slot: [],
    stored: [],
    solved,
    published: [],
    live: [],
    queuedAt: [],
    builtAt: [],
    listedAt: [],
    markedAt: [],
    items: [],
    members: [],
    itemsAt: [],
    extReaders: [],
    watch: [],
    chain: [],
    key: [],
    injectKey: [],
    heldAt: [],
    baseFlipAt: [],
    original: [],
    sourceAt: [],
    gen: [],
    pos: [],
    extrasSrc: [],
    unplaced: [],
    ownRows: [],
    extrasList: [],
    twin: [],
    savedAt: [],
    containersAt: [],
    savedColumns: [],
    decisions: solved,
    staleOccurrences: new Map(),
    rebinds: new Set(),
    pending: new Set(),
    baselineOp: 0,
    flipped: [],
    loadData: undefined,
    previousOriginals: undefined,
    journalColumn: [],
    journalAt: [],
    journalBefore: [],
    journalUndo: [],
    revision: 0,
    observation: 0,
    containerRevision: 0,
    operation: 0,
    changed: [],
    buckets: [],
    childOccurrences: [],
    sourceTouched: [],
    sourceBefore: [],
    lastNotify: EMPTY_LIST,
    committedFlips: undefined,
    readingCandidates: graph.contractGates ? new Set() : undefined,
    selectedFailures: undefined,
    gateFailures: undefined,
    ruleFailures: undefined,
    freeRanges: new Map<Graph, number[]>(),
    retiredNow: [],
    publishedCopies: new WeakMap(),
    refusedInput: false,
    ownRecords: new WeakSet(),
    work: createSettlementWork(rank),
    liveCount: 0,
  };
  const snapshot: Snapshot = {
    ...shared,
    live: [],
    solved: [],
    stored: [],
    ownRows: [],
    members: [],
    work: { rows: new Set() },
  };
  const state: State = { ...shared, snapshot };
  for (const [local, plan] of graph.selections ?? [])
    state.selectionAt[local] = plan;
  const map = instantiate(state, graph, null, -1, 0);
  for (const [name, slot] of graph.contextSlots)
    state.stored[slot] = state.solved[slot] = context?.[name];
  activate(state, graph, map);
  clearJournal(state);
  return state;
}
