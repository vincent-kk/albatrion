import { applyCommitRules } from '../../commit';
import { EMPTY_LIST } from '../../constants/empty';
import { ARRAY, OBJECT, VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';
import type { Instrument } from '../../types/instrument';
import { activate } from '../../utils/instances/activate';
import { installInitial } from '../../utils/instances/installInitial';
import { instantiate } from '../../utils/instances/instantiate';
import { relive } from '../../utils/presence/relive';
import { buildOutput } from '../../utils/readings/buildOutput';
import { readGroupValue } from '../../utils/readings/readGroupValue';
import { copyLoadData } from '../../utils/values/copyLoadData';
import { settle } from './settle';

/**
 * Mount a form: allocate the root instance, install the load data and the context, and run the load as the first
 * operation (every formula, flag and gate evaluates; the root appears, and with it every admitted field), then
 * publish the solved state.
 * @param graph - A finalized graph (`finalize` has run on it).
 * @param initial - The load data as the caller supplied it, copied on entry here.
 * @param context - The context values by context name; a name left out reads `undefined`.
 * @param instrument - Check counters a differential script reads; absent in normal use (no counter on the path).
 * @returns The mounted form; its first operation is committed, with `form.error` set when the load hit a budget
 * error. Listeners do not exist yet, so none is called.
 */
export function createForm(
  graph: Graph,
  initial: unknown,
  context: Readonly<Record<string, unknown>> | undefined,
  instrument?: Instrument,
): Form {
  const form: Form = {
    graph,
    instrument,
    tmpl: [],
    local: [],
    inst: [],
    rank: [],
    parent: [],
    depth: [],
    kind: [],
    slot: [],
    holder: [],
    stored: [],
    solved: [],
    published: [],
    live: [],
    changedAt: [],
    queuedAt: [],
    builtAt: [],
    listedAt: [],
    forcedAt: [],
    appearedAt: [],
    markedAt: [],
    nodes: [],
    listeners: [],
    items: [],
    extReaders: [],
    key: [],
    loopRunAt: [],
    verifiedAt: [],
    pending: [],
    error: null,
    flipOp: [],
    baselineOp: 0,
    baseFlipAt: [],
    wasLive: [],
    inLAt: [],
    flipped: [],
    solveFlips: [],
    installMark: 0,
    loadData: undefined,
    original: [],
    manual: false,
    batchDepth: 0,
    batchBefore: new Map<number, unknown>(),
    journal: [],
    seenValue: [],
    seenLive: [],
    ruleTouched: [],
    touchedAt: [],
    layer: 0,
    firedCount: [],
    firedOp: [],
    protectedSlots: new Set<number>(),
    revision: 0,
    operation: 0,
    loading: false,
    initialHeld: [],
    heap: [],
    changed: [],
    commitKids: new Map<number, number[]>(),
    appeared: [],
    supplied: new Set<number>(),
    buckets: [],
    sourceAt: [],
    sourceTouched: [],
    sourceBefore: [],
    lastNotify: EMPTY_LIST,
    freeRanges: new Map<Graph, number[]>(),
    retiredNow: [],
    gen: [],
    pos: [],
    extrasSrc: [],
    extrasList: [],
    asides: [],
    holderOp: [],
    holderEntry: [],
    diagnostic: false,
    refusedInput: false,
    verbRefusal: null,
  };
  // Load: every formula, flag and gate evaluates; the root appears, and with it every admitted field.
  form.operation++;
  form.revision++;
  form.loading = true;
  form.changed.length = 0;
  form.appeared.length = 0;
  const map = instantiate(form, graph, null, -1, 0);
  const data = copyLoadData(initial);
  installInitial(form, 0, data);
  for (const [name, slot] of graph.contextSlots)
    form.stored[slot] = form.solved[slot] = context?.[name];
  form.loadData = copyLoadData(data);
  form.installMark = 0;
  activate(form, graph, map);
  relive(form, 0);
  settle(form);
  applyCommitRules(form);
  form.journal.length = 0;
  form.loading = false;
  form.protectedSlots.clear();
  form.initialHeld.fill(false);
  form.changed.length = 0;
  for (let id = form.stored.length - 1; id >= 0; id--)
    if ((form.kind[id] === OBJECT || form.kind[id] === ARRAY) && form.live[id])
      form.solved[id] = buildOutput(form, id);
  for (let id = 0; id < form.stored.length; id++)
    form.published[id] = form.solved[id];
  for (let id = 0; id < form.stored.length; id++)
    if (form.kind[id] === VIRTUAL && form.live[id])
      form.published[id] = readGroupValue(form, id);
  form.supplied.clear();
  return form;
}
