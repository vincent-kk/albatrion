import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { InputRecord } from '../../../../structures/state/types/inputRecord';
import type { Instrument } from '../../../../structures/state/types/instrument';
import type { Snapshot } from '../../../../structures/state/types/snapshot';
import type { State } from '../../../../structures/state/types/state';
import { RECURSION_DEPTH_LIMIT } from '../../constants/structureLimit';
import { activate } from '../../utils/instances/activate';
import { instantiate } from '../../utils/instances/instantiate';
import { createInputRecord } from './createInputRecord';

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
  const form: Omit<State, 'snapshot' | keyof InputRecord> = {
    graph,
    depthLimit: graph.hasRecursiveLayout ? RECURSION_DEPTH_LIMIT : Infinity,
    instrument,
    guard,
    markSource: graph.markSource!,
    template: [],
    local: [],
    instanceMap: [],
    contentTemplate: [],
    contentLocal: [],
    contentMap: [],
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
    cellReaders: [],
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
    twinEnd: [],
    solvedTwin: [],
    savedAt: [],
    containersAt: [],
    savedColumns: [],
    decisions: solved,
    staleOccurrences: new Map(),
    pending: new Set(),
    baselineOp: 0,
    loadData: undefined,
    journalColumn: [],
    journalAt: [],
    journalBefore: [],
    journalUndo: [],
    revision: 0,
    observation: 0,
    containerRevision: 0,
    operation: 0,
    freeRanges: new Map<Graph, number[]>(),
    installedRanks: new WeakMap(),
    publishedCopies: new WeakMap(),
    solvedCopies: new WeakMap(),
    ownRecords: new WeakSet(),
    liveCount: 0,
  };
  // It shares what the form keeps, not the record: a replaced record would stay in it.
  const snapshot: Snapshot = {
    ...form,
    live: [],
    solved: [],
    stored: [],
    ownRows: [],
    members: [],
  };
  const state: State = {
    ...form,
    ...createInputRecord({ graph, rank }),
    snapshot,
  };
  for (const [local, plan] of graph.selections ?? [])
    state.selectionAt[local] = plan;
  const map = instantiate(state, graph, null, -1, 0);
  for (const [name, slot] of graph.contextSlots)
    state.stored[slot] = state.solved[slot] = context?.[name];
  activate(state, graph, map);
  return state;
}
