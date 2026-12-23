import { RankedIndexHeap } from '@winglet/common-utils/lib';

import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { Graph } from '../../../../structures/graph/types/graph';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import { PHASE_INPUT } from '../../../../structures/state/constants/writePhase';
import type { Instrument } from '../../../../structures/state/types/instrument';
import type { State } from '../../../../structures/state/types/state';
import { activate } from '../../utils/instances/activate';
import { instantiate } from '../../utils/instances/instantiate';
import { truncateJournal } from '../../utils/journal/truncateJournal';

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
  const state: State = {
    graph,
    instrument,
    guard,
    markSource: graph.markSource!,
    injections: undefined,
    inputReports: undefined,
    reportSources: undefined,
    template: [],
    local: [],
    instanceMap: [],
    rank,
    selectionAt: new Array(graph.count),
    placeChild: graph.placeChild!.slice(),
    readView: graph.readView!.slice(),
    installValue: graph.installValue!.slice(),
    readAccepted: graph.readAccepted!.slice(),
    acceptAt: graph.accept.slice(),
    formulaAt: graph.formula.slice(),
    parent: [],
    depth: [],
    kind: [],
    slot: [],
    stored: [],
    solved: [],
    published: [],
    live: [],
    queuedAt: [],
    builtAt: [],
    listedAt: [],
    markedAt: [],
    listeners: [],
    items: [],
    members: [],
    itemsAt: [],
    extReaders: [],
    watch: [],
    chain: [],
    rebindLevel: [],
    key: [],
    injectKey: [],
    heldAt: [],
    baseFlipAt: [],
    original: [],
    sourceAt: [],
    gen: [],
    pos: [],
    extrasSrc: [],
    extrasList: [],
    twin: [],
    rebinds: [],
    pending: new Set(),
    baselineOp: 0,
    flipped: [],
    loadData: undefined,
    previousOriginals: undefined,
    vacated: [],
    clearing: false,
    journalKind: [],
    journalColumn: [],
    journalAt: [],
    journalBefore: [],
    journalUndo: [],
    revision: 0,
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
    freeRanges: new Map<Graph, number[]>(),
    retiredNow: [],
    bareCopies: new WeakMap(),
    refusedInput: false,
    verbRefusal: null,
    heap: new RankedIndexHeap(rank),
    ruleQueue: new Set(),
    handlerQueue: new Set(),
    retries: new Set(),
    flagQueue: new Set(),
    publishQueue: new Set(),
    cellQueue: new Set(),
    layoutQueue: new Set(),
    selected: new Map(),
    entering: new Set(),
    carried: new Set(),
    ownRecords: new WeakSet(),
    loaded: [],
    parked: new Map(),
    arrivals: new Map(),
    foreseen: new Set(),
    insertedItem: undefined,
    heldRecords: new Map(),
    writtenExtents: new Map(),
    writePhase: PHASE_INPUT,
    liveCount: 0,
    restless: new Set(),
    restlessHandlers: new Set(),
    hasForgotten: false,
    exceeded: undefined,
  };
  for (const [local, plan] of graph.selections ?? [])
    state.selectionAt[local] = plan;
  const map = instantiate(state, graph, null, -1, 0);
  for (const [name, slot] of graph.contextSlots)
    state.stored[slot] = state.solved[slot] = context?.[name];
  activate(state, graph, map);
  truncateJournal(state, 0, 0);
  return state;
}
