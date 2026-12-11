// Probe 5 replacement of `settle/entries/index.ts`, loaded by p5/hook.mjs in place of the product's entries module:
// the resolve hook maps the specifier './entries' of settle/index.ts to this file. Everything else of the product
// (FieldNode, write chain, record, events, delivery, kept publish files) runs unchanged.
// Engine: the propagation core (../engine.ts) over a graph compiled from the product's Blueprint (compileBlueprint).
// Head (publishPropagationOutcome of the plan) and publisher (publishChangedRecords / publishChangedField) are below.
import * as coreNs from '../engine.ts';
const core = (coreNs as any).default ?? coreNs;
import { compileBlueprint, counters, selectionBundle, selectionKey, requiredUnder, setGuardRuntime, failures, injects, type Compiled } from './compileBlueprint.mts';
const { Form, OBJECT, FLAG, LEAF, ARRAY } = core as any;
type Form = any;

const E = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine';
const { assertFieldNodeWritable } = await import(`${E}/settle/entries/utils/inputs/assertFieldNodeWritable.ts`);
const { isMergeWrite } = await import(`${E}/settle/entries/utils/inputs/isMergeWrite.ts`);
const { captureFieldNodeChange, markFieldNodeEvent, FieldNodeEventType, recordInputEmission, updateFieldNodeNameAndPath, captureControlledPropertyBaseline } = await import(`${E}/record/index.ts`);
const { getItemEntries } = await import(`${E}/blueprint/index.ts`);
const { rejectArrayOperation } = await import(`${E}/behaviors/index.ts`);
const { readArrayLength } = await import(`${E}/settle/publish/index.ts`);
const { readLoadSegments } = await import(`${E}/settle/publish/utils/readings/readLoadSegments.ts`);
const { publishArrayValidationMoves } = await import(`${E}/settle/publish/utils/validation/publishArrayValidationMoves.ts`);
const { PublishedLoadData } = await import(`${E}/settle/publish/utils/readings/PublishedLoadData.ts`);

/**
 * Probe 6c: a core root's load originals for readFieldNodeDefaultValue (readMountedLoadOriginal.ts reads
 * `runtime.loadSnapshot` through getLoadValue, which defers to `PublishedLoadData.read` for this class): the original of
 * the live field at the address (core originalOf: MODEL 411, an item slot keeps its own original through moves; array
 * edits leave the load data intact); an address no live field holds reads the load data there.
 */
class CoreLoadData extends PublishedLoadData {
  #state: any;
  constructor(state: any) {
    super(state.loadSnapshot, undefined);
    this.#state = state;
  }
  read(pointer: string, tokens: readonly string[]): unknown {
    const form = this.#state.form;
    // A field inside an array item reads its item slot's original; any other address reads the load data copied at the
    // edge (state.loadSnapshot, as the product's own snapshot), so plain forms read exactly what they read before.
    const node = form.find(pointer === '' ? '' : pointer);
    if (node && form.tmpl[node.id].level > 0) return form.originalOf(node.id);
    let value: any = this.#state.loadSnapshot;
    for (const t of tokens) {
      if (value === null || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, t)) return undefined;
      value = value[t];
    }
    return value;
  }
}
const { FieldNodeWriteKind, WriteOption } = await import(`${E}/types/value.ts`);
const { createPublishedChild } = await import(`${E}/settle/publish/utils/record/createPublishedChild.ts`);
const { bindSelectedTemplate } = await import(`${E}/settle/publish/utils/record/bindSelectedTemplate.ts`);
const { publishRecordChildren } = await import(`${E}/settle/publish/utils/record/publishRecordChildren.ts`);
const { advanceLoadInteractionEpochs } = await import(`${E}/settle/publish/utils/record/advanceLoadInteractionEpochs.ts`);
const { publishInteractionPatch } = await import(`${E}/settle/publish/utils/record/publishInteractionPatch.ts`);
const { createRecordDelivery } = await import(`${E}/settle/publish/utils/delivery/createRecordDelivery.ts`);
const { stagePublication } = await import(`${E}/settle/publish/utils/delivery/stagePublication.ts`);
const { publishSettlementEvents } = await import(`${E}/settle/publish/utils/delivery/publishSettlementEvents.ts`);
const { publishMisfitReadings } = await import(`${E}/settle/publish/utils/delivery/publishMisfitReadings.ts`);
const { markAutomaticSources } = await import(`${E}/settle/publish/utils/delivery/markAutomaticSources.ts`);
const { sameValue } = await import(`${E}/utils/compute/sameValue.ts`);
const { retirePublishedChild } = await import(`${E}/settle/publish/utils/record/retirePublishedChild.ts`);
const { relocateRetiredRecords } = await import(`${E}/settle/publish/utils/record/relocateRetiredRecords.ts`);
const { reuseInactiveEntry } = await import(`${E}/settle/publish/utils/record/reuseInactiveEntry.ts`);
const { reuseInactiveList } = await import(`${E}/settle/publish/utils/record/reuseInactiveList.ts`);
const { joinPointer } = await import(`${E}/../../helpers/jsonPointer/index.ts`);
const { queueWholeValueWarning } = await import(`${E}/settle/publish/utils/warnings/queueWholeValueWarning.ts`);
const { readTypeConflicts } = await import(`${E}/settle/publish/utils/delivery/readTypeConflicts.ts`);
const { recordOperationReports } = await import(`${E}/settle/publish/utils/delivery/recordOperationReports.ts`);
const { copyCallerInput, CYCLIC_INPUT } = await import(`${E}/settle/utils/writes/copyCallerInput.ts`);
const { SETTLEMENT_BUDGET } = await import(`${E}/settle/utils/budget/settlementBudget.ts`);
const { throwUnclaimedOperationFailures } = await import(`${E}/settle/publish/utils/delivery/throwUnclaimedOperationFailures.ts`);
const { sameModelValue } = await import(`${E}/settle/utils/readings/sameModelValue.ts`);
const { resolveDependencyPath } = await import(`${E}/utils/paths/resolveDependencyPath.ts`);
const { readOutput } = await import(`${E}/settle/utils/readings/readOutput.ts`);
const { shallowPatch } = await import(`${E}/record/index.ts`);
const { FieldNodeState } = await import(`${E}/types/state.ts`);

/**
 * Probe 6d (MODEL "Interaction"; evaluateInteraction.ts:19-110 for the record of a decision and of a failure): at each
 * commit, each attached `resetInteraction` predicate of a live field takes its value on the commit's readings. An
 * unchanged successful value is reused (its inputs compare equal and the field neither entered nor lies in a load
 * scope); a prior failure is attempted again. When true, it clears Edited and Touched on a load scope over the field,
 * on the field's entry, or when the same predicate was false at the preceding commit; a throw keeps the previous value
 * and reports (ExpressionThrew, evaluateInteraction.ts:56-70). A cleared record advances its interaction epoch and
 * publishes a clean state (publishRecordOutcome.ts:141-155). Returns the failure reports.
 */
function publishInteractionResets(state: CoreState, delivery: any, entered: (id: number) => boolean, scope: string | undefined): any[] {
  const { form } = state;
  const memory = (state.resetMemory ??= new Map());
  const failed: any[] = [];
  const live = new Set<number>();
  let output: unknown;
  let hasOutput = false;
  for (const id of state.bound) {
    if (!form.live[id] || !isField(form, id)) continue;
    const resets = bundleOf(state, id).resets;
    if (!resets) continue;
    live.add(id);
    const node = state.records[id];
    if (!node) continue;
    const path = node.path;
    const inScope = scope !== undefined && (path === scope || path.startsWith(scope === '' ? '/' : scope + '/'));
    const isNew = entered(id);
    const decisions: Map<string, any> = memory.get(id) ?? new Map();
    let clear = false;
    for (const reset of resets) {
      const before = decisions.get(reset.schemaPath);
      let value: boolean | undefined = reset.value;
      let inputs: unknown[] | undefined;
      if (value === undefined) {
        const e = reset.expression;
        if (!e) continue;
        if (!hasOutput) { output = form.outAt(0); hasOutput = true; }
        inputs = e.dependencies.map((dep: string) => {
          const at = resolveDependencyPath(path, dep);
          return at === '@' || at.startsWith('@') ? state.context : readOutput(output, at);
        });
        const reuse = before && !before.failed && !isNew && !inScope && before.inputs.length === inputs.length && before.inputs.every((v: unknown, i: number) => sameModelValue(v, inputs![i]));
        if (reuse) value = before.value;
        else try {
          value = Boolean(e.evaluate(inputs));
        } catch (cause) {
          failed.push({ instance: id, declaration: reset.schemaPath, reportingDeclaration: reset.reporting, occurrence: instancePath(form, id),
            error: new SchemaFormError(FormErrorCode.ExpressionThrew, `Reset interaction expression failed at ${reset.schemaPath}`, { cause, path, schemaPath: reset.schemaPath }) });
          decisions.set(reset.schemaPath, { value: before?.value, inputs, failed: true });
          continue;
        }
      }
      if (value && (isNew || before?.value === false || inScope)) clear = true;
      decisions.set(reset.schemaPath, { value, inputs: inputs ?? [], failed: false });
    }
    memory.set(id, decisions);
    if (clear) {
      node.__interactionEpoch__ += 1;
      node.__state__ = captureFieldNodeChange(node, '__state__', shallowPatch(node.__state__, { [FieldNodeState.Edited]: false, [FieldNodeState.Touched]: false }));
      delivery.changedNodes.add(node);
    }
  }
  for (const id of [...memory.keys()]) if (!live.has(id)) memory.delete(id);
  return failed.sort(compareDeclarationFailures).map((evaluation) => ({ kind: 'declaration', evaluation }));
}

const { isolateHandlerContext } = await import(`${E}/settle/react/utils/injects/isolateHandlerContext.ts`);

/**
 * Probe 6d (MODEL injectTo: "A firing handler receives that input and a context with dataPath, schemaPath, jsonSchema,
 * parentValue, parentJSONSchema, rootValue, rootJSONSchema and context, all from the same x"; readHandlerContext.ts and
 * invokeInject.ts:43-50 for the shape and the copies): the core calls the handler while the layer's view is its solved
 * state, so the values are read from it. While the handler runs, a public write is refused with the handler warning
 * (MODEL: "A public write issued from inside a handler ... is refused with the same warning").
 */
function bindHandlers(state: { context: unknown; handlerActive?: string }): void {
  injects.call = (handler, value, ctx, schemaPath) => {
    const form = ctx.form;
    const id: number = ctx.occurrence;
    const up = form.parent[id];
    const schemaOf = (x: number) => cbOf(form, x).bundles[form.local[x]].effectiveSchema.schema;
    const context = {
      dataPath: ctx.dataPath,
      schemaPath: cbOf(form, id).bundles[form.local[id]].template.schemaPath,
      jsonSchema: schemaOf(id),
      parentValue: up >= 0 ? form.outAt(up) : null,
      parentJSONSchema: up >= 0 ? schemaOf(up) : null,
      rootValue: form.outAt(0),
      rootJSONSchema: schemaOf(0),
      context: state.context,
    };
    const previous = state.handlerActive;
    state.handlerActive = schemaPath;
    try {
      return handler(copyCallerInput(value), isolateHandlerContext(context));
    } finally {
      state.handlerActive = previous;
    }
  };
}

/**
 * Probe 6d: the handler refusals of the operation: writes refused inside a handler (recordOperationReports.ts:51-71,
 * `handlerWriteRefused`) and returns refused for a missing target (invokeInjectLayer.ts:78-94, INJECT_TARGET_MISSING
 * with the returned address, the firing field and the control's schema path), one per firing occurrence, the latest.
 */
function handlerReports(state: CoreState): any[] {
  const out: any[] = state.callbackRefusals?.splice(0) ?? [];
  const pairs: unknown[] = state.form.injectRefusals;
  state.form.injectRefusals = [];
  if (!pairs?.length) return out;
  const latest = new Map<number, string>();
  for (let i = 0; i < pairs.length; i += 2) latest.set(pairs[i] as number, pairs[i + 1] as string);
  for (const [id, address] of latest) {
    const b = cbOf(state.form, id).bundles[state.form.local[id]];
    const schemaPath = b.inject?.schemaPath ?? '';
    const dataPath = state.form.pathOf(id);
    out.push({ kind: 'declaration', evaluation: { instance: id, declaration: schemaPath, reportingDeclaration: b.inject?.reporting ?? { id: 0, order: [] }, occurrence: instancePath(state.form, id),
      error: new SchemaFormError(FormErrorCode.InjectTargetMissing, `Injection target missing at ${schemaPath}`, { path: address, sourcePath: dataPath, schemaPath, cause: address }) } });
  }
  return out;
}

const { compareDeclarationFailures } = await import(`${E}/settle/operation/utils/budget/compareDeclarationFailures.ts`);
const { FormErrorCode, SchemaFormError } = await import(`${E}/../../errors/index.ts`);

/**
 * Probe 6d (MODEL "A declaration that throws"; operation.ts:637-645 orders the surviving failures by
 * compareDeclarationFailures and reports each as `{ kind: 'declaration', evaluation }`): the failures that survived the
 * operation (compileBlueprint's sink), each at its host's occurrence, live or not (collectEquationEvaluations.ts:28-54
 * looks the host up by pointer among the current lifetimes; a pointer with none reports nothing), with the product's error code, message and details.
 */
function declarationReports(state: CoreState): any[] {
  const sink = state.failures;
  if (!sink?.size) return handlerReports(state);
  const { form } = state;
  const out: any[] = [];
  for (const entry of sink.values()) {
    if (!entry) continue;
    const { meta, cause } = entry;
    // A host that is not live is found through the form graph's pointer index (its occurrence id is its instance).
    const instance: number | undefined = form.find(meta.pointer)?.id ?? (state.compiled.graph as any).byPointer.get(meta.pointer)?.[0];
    if (instance === undefined) continue;
    const code = meta.code === 'guard' ? FormErrorCode.GuardFailed : FormErrorCode.ExpressionThrew;
    const error = new SchemaFormError(code, meta.message, { cause, path: meta.pointer, schemaPath: meta.declaration });
    out.push({ instance, declaration: meta.declaration, error, reportingDeclaration: meta.reporting ?? { id: 0, order: [] }, occurrence: instancePath(form, instance) });
  }
  return [...handlerReports(state), ...out.sort(compareDeclarationFailures).map((evaluation) => ({ kind: 'declaration', evaluation }))];
}

/**
 * Probe 6d: one operation's facts for the input refresh screen (the product's InputScreenMember,
 * settle/publish/types/inputScreen.ts, read by p5/replaced/compareDeliveryEmissions.mts). `changedSlots` replaces
 * `previousSources`: the instances whose stored slot this operation changed. Created only while the root observes
 * input (publishRecordOutcome.ts:73-76, 100-103: a batch is open or an input emission is held or recorded).
 */
interface CoreMember {
  core: true;
  addressedWrites: Map<string, boolean>;
  emitter?: { instance: number; lifetime: unknown };
  changedSlots: number[];
  previousFields: Map<number, unknown>;
  changedValues: Set<number>;
}
const observesInput = (runtime: any): boolean => !!(runtime.batchDepth || runtime.heldInputEmissions?.size || runtime.inputEmissions?.length);

/** Probe 6d: the member of the operation just run, or undefined when the root observes no input. */
function openMember(state: CoreState, addressedWrites: Map<string, boolean>, emitter?: CoreMember['emitter']): void {
  state.member = undefined;
  if (!observesInput(state.records[0].runtime)) return;
  const { form, compiled } = state;
  const arrays = (compiled as any).hasArray;
  const changedSlots: number[] = [];
  const touched = form.sourceTouched;
  for (let i = 0; i < touched.length; i++) {
    const at = touched[i];
    const before = form.sourceBefore[i], now = form.stored[at];
    if (now !== before && !(now !== now && before !== before)) changedSlots.push(arrays ? at : compiled.slotOwner[at]);
  }
  state.member = { core: true, addressedWrites, emitter, changedSlots, previousFields: new Map(), changedValues: new Set() };
}

/**
 * recordAddressedWrite.ts:15-30 over a record's path: a whole write addresses its target with its subtree; a merge of a
 * plain object addresses the target alone and each named key recursively. The product walks its copied input; the edge
 * holds the caller's input, so it reads own data properties through their descriptors (a getter is never invoked here:
 * MODEL 63, each own key is read once, by the core's copy) and addresses an accessor key with its subtree.
 */
function addressed(node: any, value: unknown, merge: boolean): Map<string, boolean> {
  const map = new Map<string, boolean>();
  const visit = (pointer: string, v: unknown) => {
    if (map.get(pointer)) return;
    if (!merge || !isRecordValue(v) || Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null) { map.set(pointer, true); return; }
    map.set(pointer, false);
    for (const key of Object.getOwnPropertyNames(v)) {
      const d = Object.getOwnPropertyDescriptor(v, key)!;
      const at = `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;
      if ('value' in d) visit(at, d.value);
      else map.set(at, true);
    }
  };
  visit(node.path, value);
  return map;
}

export { assertFieldNodeWritable, isMergeWrite, counters };
(globalThis as any).__p5counters = counters;

/** Per mounted root: the compiled graph, the core form and the binding of records to occurrences. */
interface CoreState {
  compiled: Compiled;
  form: Form;
  records: any[];
  occurrenceOf: WeakMap<object, number>;
  context: unknown;
  /**
   * Probe 5c R2 (rule): per-publication scratch kept per mounted form instead of rebuilt per operation. A reading is
   * valid for the publication that assembled it (`readingPub` against `pub`); an occurrence is listed once per
   * operation (`seenAt` against the core's operation stamp); the misfit lookup and the written-address set are one
   * object each per form (publishMisfitReadings.ts reads both synchronously and keeps neither).
   */
  pub: number;
  readingAt: any[];
  readingPub: number[];
  seenAt: number[];
  written: Set<string>;
  lookup: { get(node: any): any };
  /** Item 0: attached by a non-mount entry; the next publication binds every live field (each record entering). */
  unpublished: boolean;
  /** Probe 6b: occurrences whose type conflict the last publication carried (readTypeConflicts.ts:33-37 reads it). */
  conflicts: Set<number>;
  /** Probe 6b: the last published selection key of each address gated differently. */
  selection: (string | undefined)[];
  /** Probe 6b: the load data of the last load (retirePublishedChild.ts reads a departing record's load value from it). */
  loadSnapshot: unknown;
  /** Probe 6b: the inactive-value entry last published per address slot (publishInactiveRecords.ts:17-20, 56-60). */
  inactivePrev: Map<number, any>;
  /** Probe 6d: the last decision and inputs of each attached resetInteraction predicate, per live instance. */
  resetMemory?: Map<number, Map<string, any>>;
  /** Probe 6d: the control path of the handler running now, and the writes refused inside handlers. */
  handlerActive?: string;
  callbackRefusals?: any[];
  /** Probe 6d: the declaration failures of the operation being run (compileBlueprint `failures.sink`). */
  failures?: Map<string, any>;
  /** Probe 6d: the input screen member of the operation being published (openMember), and the reading reader the
   * replaced compareDeliveryEmissions uses. */
  member?: CoreMember;
  readField: (id: number) => any;
  /** Probe 6d: during a whole load's publication, the load data before it (publishRecordOutcome.ts:119-124 hands the
   * preceding snapshot to retiring records). */
  previousSnapshot?: unknown;
  /** Probe 6c: instances holding a record, and the core generation each record was bound at (a reused range differs). */
  bound: Set<number>;
  recordGen: number[];
}

/**
 * Probe 6c (arrays): occurrences are core instances. The form's graph is instance 0..count-1 (its map is the identity);
 * every array item is an instance of its item template allocated after it (core R2). An instance's facts come from its
 * template graph (`form.tmpl[x]`, local `form.local[x]`, map `form.inst[x]`) and the per-graph bundles that
 * compileBlueprint attaches as `graph.cb`. Fields are the first `cb.fieldCount` locals of a graph.
 */
const cbOf = (form: any, id: number): any => form.tmpl[id].cb;
const isField = (form: any, id: number): boolean => form.tmpl[id] !== undefined && form.kind[id] !== FLAG && form.local[id] < form.tmpl[id].cb.fieldCount;

/** Probe 6c: the bundle of an instance under its current selection. */
function bundleOf(state: CoreState, id: number): any {
  const { form } = state;
  const cb = cbOf(form, id);
  const l = form.local[id];
  return cb.selectors[l] ? selectionBundle(cb, l, form.solved, form.inst[id]) : cb.bundles[l];
}

/** Probe 6c: path tokens of an instance: property names, and item positions as numbers (FieldReading.path). */
function instancePath(form: any, id: number): (string | number)[] {
  const out: (string | number)[] = [];
  for (let at = id; form.parent[at] >= 0; at = form.parent[at])
    out.push(form.kind[form.parent[at]] === ARRAY ? form.pos[at] : form.tmpl[at].key[form.local[at]]);
  return out.reverse();
}

/** Probe 6c: the layout preorder key of an instance: per step, its declaration local or its item position. */
function orderKey(form: any, id: number): number[] {
  const out: number[] = [];
  for (let at = id; form.parent[at] >= 0; at = form.parent[at]) out.push(form.kind[form.parent[at]] === ARRAY ? form.pos[at] : form.local[at]);
  return out.reverse();
}
function preorder(form: any): (a: number, b: number) => number {
  const keys = new Map<number, number[]>();
  const key = (x: number) => keys.get(x) ?? (keys.set(x, orderKey(form, x)), keys.get(x)!);
  return (a, b) => {
    const ka = key(a), kb = key(b);
    for (let i = 0; i < ka.length && i < kb.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return ka.length - kb.length;
  };
}

/**
 * Probe 6c: the load snapshot a retiring record reads its load value from (retirePublishedChild.ts: getLoadValue at the
 * record's preceding path): the instance's original portion before the operation (core originalOf: an item slot's own
 * original, MODEL 411), placed at the record's path segments.
 */
function retiredSnapshot(form: any, id: number, node: any): unknown {
  const value = form.originalOf(id);
  let out: unknown = value;
  const segments = readLoadSegments(node);
  for (let i = segments.length - 1; i >= 0; i--) out = { [String(segments[i])]: out };
  return out;
}

const isRecordValue = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const isEmptyOutput = (v: unknown): boolean => v === "" || (Array.isArray(v) ? v.length === 0 : isRecordValue(v) && Object.getPrototypeOf(v) === Object.prototype && Object.keys(v).length === 0);

/** Path tokens of a field occurrence (slice: names only). */
function pathOf(g: any, id: number): string[] {
  const out: string[] = [];
  for (let at = id; g.parent[at] >= 0; at = g.parent[at]) out.push(g.key[at]);
  return out.reverse();
}

/**
 * The reading of one occurrence (32 properties: B and C as fields, R and D as prototype getters). Probe 5b: the getters
 * live on the prototype instead of being defined on every reading object.
 * Probe 5c R1 (rule): a reading's path, context and static flag part are pure functions of the occurrence's compiled
 * bundle, which is fixed for the occurrence's life in the slice (no gate, no array: compileBlueprint.mts), so they are
 * built once per occurrence, not per operation; a field without flag cells publishes its static flag part itself
 * (MODEL 112, 116). The four optional `true` fields are always assigned (undefined when false): FieldReading declares
 * them `?: true` (settle/types/solvedState.ts:133-147) and every reader compares `=== true`, so one object shape serves all.
 */
class Reading {
  declare hasTypeConflict: true | undefined;
  declare isRequired: true | undefined;
  declare isMisfit: true | undefined;
  declare hasChildLayout: true | undefined;
  declare template: unknown;
  declare selectedTemplate: unknown;
  declare strategy: unknown;
  declare entry: unknown;
  declare effectiveSchema: any;
  declare types: unknown;
  declare selectedDeclarationIds: unknown;
  declare settings: any;
  declare value: unknown;
  declare localOutput: unknown;
  declare flags: { visible: boolean; readOnly: boolean; disabled: boolean };
  declare readonly path: string[];
  #id: number;
  #c: Compiled;
  #form: any;
  #base: any;
  #array: unknown;
  constructor(state: CoreState, id: number) {
    const { form, compiled } = state;
    // Probe 6b: an address gated differently publishes the facets of its current selection.
    // Probe 6c: by the instance's template graph, local id and map.
    const cb = cbOf(form, id);
    const l = form.local[id];
    const map = form.inst[id];
    const b = cb.selectors[l] ? selectionBundle(cb, l, form.solved, map) : cb.bundles[l];
    const v = form.published[id];
    const cells = b.flagCells;
    this.#id = id; this.#c = compiled; this.#form = form; this.#base = cb.bundles[l];
    this.hasTypeConflict = b.hasTypeConflict ? true : undefined;
    this.isRequired = (cb.selectors[cb.graph.parent[l]] ? requiredUnder(cb, l, form.solved, map) : b.isRequired) ? true : undefined;
    this.isMisfit = form.misfit(id) ? true : undefined;
    this.hasChildLayout = form.kind[id] === OBJECT || form.kind[id] === ARRAY ? true : undefined;
    this.#array = form.kind[id] === ARRAY ? b.template.id : undefined;
    this.template = b.template.id;
    this.selectedTemplate = b.selectedTemplate;
    this.strategy = b.strategy;
    this.entry = b.entry;
    this.effectiveSchema = b.effectiveSchema;
    this.types = b.types;
    this.selectedDeclarationIds = b.selectedDeclarationIds;
    this.settings = b.settings;
    this.value = v;
    // collectSolvedView.ts:303-308: localOutput is the field's own output, after its own `omitEmpty` (MODEL 140; the root
    // keeps its empty container).
    // Probe 6c (collectSolvedView.ts:297-302): an item's local output is its position in the parent's output.
    const up = form.parent[id];
    const isItem = up >= 0 && form.kind[up] === ARRAY;
    const at = isItem && v === undefined && Array.isArray(form.published[up]) ? form.published[up][form.pos[id]] : v;
    this.localOutput = id === 0 || isItem ? at : !isEmptyOutput(v) ? v : undefined;
    // MODEL 112, 116: an expression flag combines with the static part (visible AND, readOnly / disabled OR).
    this.flags = cells.visible < 0 && cells.readOnly < 0 && cells.disabled < 0 ? b.flags : {
      visible: cells.visible < 0 ? b.flags.visible : b.flags.visible && form.solved[map[cells.visible]] === true,
      readOnly: cells.readOnly < 0 ? b.flags.readOnly : b.flags.readOnly || form.solved[map[cells.readOnly]] === true,
      disabled: cells.disabled < 0 ? b.flags.disabled : b.flags.disabled || form.solved[map[cells.disabled]] === true,
    };
  }
  // Probe 6c: an item instance's path follows its position, so only the form graph's paths are cached.
  get path() {
    const f = this.#form;
    if (f.tmpl[this.#id] !== this.#c.graph) return Object.freeze(instancePath(f, this.#id)) as any;
    return this.#c.paths[this.#id] ??= Object.freeze(pathOf(this.#c.graph, this.#id)) as string[];
  }
  get instance() { return this.#id; }
  get slot() { return String(this.#form.slot[this.#id]); }
  get parent() { const p = this.#form.parent[this.#id]; return p < 0 ? undefined : p; }
  get rank() { return [this.#form.rank[this.#id]]; }
  get output() { return this.#form.outAt(this.#id); }
  get injectDeclarations() { return []; }
  get departure() { return { hasOwnSetting: false }; }
  get context() {
    const c = this.#c, id = this.#id;
    const cached = this.#form.tmpl[id] === c.graph;
    const known = cached ? c.contexts[id] : undefined;
    if (known) return known;
    const path = this.path;
    const b = this.#base;
    const context = Object.freeze({ dataPath: path.length ? '/' + path.join('/') : '', schemaPath: b.template.schemaPath, jsonSchema: b.effectiveSchema.schema });
    if (cached) c.contexts[id] = context;
    return context;
  }
  get arrayTemplate() { return this.#array; }
  get hasSplitLayout() { return undefined; }
  get layoutSource() { return undefined; }
  get activeGatedBranches() { return undefined; }
  get terminalSource() { return undefined; }
  get isArrayBranch() { return this.#array !== undefined ? true : undefined; }
  get canEditArray() { return this.#array !== undefined ? true : undefined; }
  get typeConflictSchemaPath() { return undefined; }
}

/** The reading of one occurrence in this operation, assembled once per operation. */
function readingOf(state: CoreState, id: number): any {
  if (state.readingPub[id] === state.pub) return state.readingAt[id];
  counters.readings++;
  const reading = new Reading(state, id);
  state.readingAt[id] = reading;
  state.readingPub[id] = state.pub;
  return reading;
}

/** `node.source` and `node.extras` (MODEL 126, 93): a scalar slot as stored; an object slot's undeclared keys. */
// Probe 5b: cached per occurrence by the stored object's identity, so an unchanged object slot is not rescanned.
const sourceCache = new WeakMap<object, { id: number; result: [unknown, unknown] }>();
function sourceOf(state: CoreState, id: number): [unknown, unknown] {
  const { form } = state;
  // Probe 6c (readHeldSource.ts: a branch array's held source is its installed array): the items' carried sources.
  // A rejected own source (a scalar or an object at the array's slot) is published as held (MODEL 126).
  if (form.kind[id] === ARRAY) {
    const own = form.stored[form.slot[id]];
    return [own !== undefined && !Array.isArray(own) ? own : form.sourceOf(id), undefined];
  }
  const stored = form.stored[form.slot[id]];
  if (form.kind[id] !== OBJECT || !isRecordValue(stored)) return [stored, undefined];
  const hit = sourceCache.get(stored);
  if (hit && hit.id === id) return hit.result;
  const named = form.tmpl[id].childByKey[form.local[id]]!;
  const extras: Record<string, unknown> = {};
  let any = false;
  for (const k of Object.keys(stored)) if (!named.has(k) && stored[k] !== undefined) { extras[k] = stored[k]; any = true; }
  const result: [unknown, unknown] = [extras, any ? extras : undefined];
  sourceCache.set(stored, { id, result });
  return result;
}

/**
 * Rewrite of publishRecordField.ts:24-104 for the core: the same record fields, from a reading and the slot source.
 * Values are the core's published objects (identity-stable), so no second comparison of contents.
 */
function publishChangedField(state: CoreState, node: any, id: number, reading: any, context: any): void {
  counters.records++;
  node.__selectedDeclarationIds__ = reading.selectedDeclarationIds;
  if (node.__schema__ !== reading.effectiveSchema) node.__schema__ = captureFieldNodeChange(node, '__schema__', reading.effectiveSchema);
  node.isActive = captureFieldNodeChange(node, 'isActive', true);
  if (node.__value__ !== reading.value) node.__value__ = captureFieldNodeChange(node, '__value__', reading.value);
  if (node.__outputValue__ !== reading.localOutput) node.__outputValue__ = captureFieldNodeChange(node, '__outputValue__', reading.localOutput);
  const [source, extras] = sourceOf(state, id);
  if (!sameValue(node.source, source) || !sameValue(node.extras, extras)) {
    node.source = source;
    node.extras = extras;
    context.changedSource.add(node.path);
    if (node === context.target) context.sourceKinds.set(node.path, context.kind);
    else if (reading.settings?.derived !== undefined) context.sourceKinds.set(node.path, FieldNodeWriteKind.Automatic);
  }
  // publishRecordField.ts:89-96: a branch array's item count; 0 for any other field.
  node.__itemCount__ = state.form.kind[id] === ARRAY ? state.form.extentOf(id) : 0;
  const { visible, readOnly, disabled } = reading.flags;
  node.isVisible = captureFieldNodeChange(node, 'isVisible', visible);
  node.isReadOnly = captureFieldNodeChange(node, 'isReadOnly', readOnly);
  node.isDisabled = captureFieldNodeChange(node, 'isDisabled', disabled);
  const isRequired = reading.isRequired === true;
  const requiredChanged = node.isRequired !== isRequired;
  if (requiredChanged) {
    node.isRequired = isRequired;
    if (node.__isDeliveryInitialized__) markFieldNodeEvent(node, FieldNodeEventType.UpdateControlledProperties);
  }
  if (requiredChanged || node.__deliveryChanges__ || context.changedSource.has(node.path)) context.changedNodes.add(node);
}

const ascending = (a: number, b: number) => a - b;

/** Field occurrences whose reading or source this operation changed, in occurrence (pre-)order. */
function changedOccurrences(state: CoreState): number[] {
  const { form, compiled } = state;
  const g: any = compiled.graph;
  const out: number[] = [];
  const seen = state.seenAt;
  const op = form.operation;
  const notify = form.lastNotify;
  // Probe 6c: by instance (a flag's owner through its instance map; fields by their graph's field count).
  const arrays = (compiled as any).hasArray;
  const count = arrays ? form.stored.length : compiled.fieldCount;
  for (let i = 0; i < notify.length; i++) {
    const x = notify[i];
    const id = form.kind[x] === FLAG ? form.inst[x][form.tmpl[x].owner[form.local[x]]] : x;
    if (isField(form, id) && seen[id] !== op) { seen[id] = op; out.push(id); }
  }
  // Probe 6b: an address whose selection changed is published with its children (their required marks).
  if (compiled.selectors.length || arrays) for (let id = 0; id < count; id++) {
    if (!isField(form, id)) continue;
    const cb = cbOf(form, id);
    const l = form.local[id];
    if (!cb.selectors[l]) continue;
    const key = selectionKey(cb, l, form.solved, form.inst[id]);
    if (key === state.selection[id]) continue;
    state.selection[id] = key;
    if (form.live[id] && seen[id] !== op) { seen[id] = op; out.push(id); }
    if (form.kind[id] === OBJECT) for (const c of form.tmpl[id].children[l]) {
      const x = form.inst[id][c];
      if (form.live[x] && seen[x] !== op) { seen[x] = op; out.push(x); }
    }
  }
  // Probe 6b: a field whose liveness flipped in this operation (D0 stamp `flipOp`) is published (entered, suspended).
  if (g.hasGate) for (let id = 0; id < count; id++)
    if (form.flipOp[id] === op && isField(form, id) && seen[id] !== op) { seen[id] = op; out.push(id); }
  // A slot touched by the operation is changed only when its stored source differs from its first-touch value.
  // Probe 6c: a field's slot is its own instance (compileBlueprint gives each occurrence its own slot).
  const touched = form.sourceTouched;
  for (let i = 0; i < touched.length; i++) {
    const at = touched[i];
    const before = form.sourceBefore[i];
    const now = form.stored[at];
    const id = arrays ? at : compiled.slotOwner[at];
    if (now !== before && !(now !== now && before !== before) && isField(form, id) && seen[id] !== op) { seen[id] = op; out.push(id); }
  }
  return out.length > 1 ? out.sort(ascending) : out;
}

/**
 * Probe 6c (publishRecordReadings.ts:66-100, 104-160): records against the core's instances after an operation on a
 * form with arrays. (1) A bound record whose instance is no longer live, or whose instance range was reused (another
 * generation), retires with its load value before the operation and exits (lines 66-85, 94-97). (2) A surviving record
 * whose instance moved takes its new name and path, recording a path change (lines 141-154). (3) Every live field
 * instance without a record is returned for creation (lines 112-139). Arrays whose items changed are reshaped.
 */
function syncInstances(state: CoreState, delivery: any, reshaped: Set<number>, retired: any[], movedOut: number[]): number[] {
  const { form } = state;
  const order = preorder(form);
  const gone = [...state.bound].filter((id) => id !== 0 && (!form.live[id] || form.gen[id] !== state.recordGen[id])).sort(order);
  for (const id of gone) {
    const node = state.records[id];
    state.bound.delete(id);
    state.records[id] = undefined;
    if (!node) continue;
    state.occurrenceOf.delete(node);
    retirePublishedChild(node, delivery, retiredSnapshot(form, id, node));
    delivery.exitedNodes.add(node);
    retired.push(node);
    const up = form.parent[id];
    if (up >= 0 && form.live[up]) reshaped.add(up);
  }
  const create: number[] = [];
  const moved: number[] = [];
  for (let id = 0; id < form.stored.length; id++) {
    if (!form.live[id] || !isField(form, id)) continue;
    const node = state.records[id];
    if (!node) { create.push(id); continue; }
    if (form.tmpl[id].level > 0) moved.push(id);
  }
  moved.sort(order);
  for (const id of moved) {
    const node = state.records[id];
    const path = instancePath(form, id);
    const pointer = path.length ? '/' + path.join('/') : '';
    const parent = state.records[form.parent[id]];
    const name = String(path.at(-1) ?? '');
    if (node.name === name && node.__parent__ === parent && node.path === pointer) continue;
    const previous = node.path;
    updateFieldNodeNameAndPath(node, name, parent);
    if (node.path !== previous) {
      captureControlledPropertyBaseline(node, node.runtime.misfitPaths.has(previous));
      node.runtime.misfitPaths.delete(previous);
      delivery.pathChanges.push({ node, previous, current: node.path });
      movedOut.push(id);
    }
    reshaped.add(form.parent[id]);
  }
  return create;
}

/** Item 2 split only: a lap timer adding the time since its previous lap to the named accumulator. */
function lapTimer(T: Record<string, number>): (k: string) => void {
  let tp = performance.now();
  return (k) => { const n = performance.now(); T[k] = (T[k] ?? 0) + n - tp; tp = n; };
}

/** Core head (plan: publishPropagationOutcome) and changed-record publisher (publishChangedRecords). */
function publishOutcome(state: CoreState, target: any, kind: any, changed: readonly number[], loadScope: any, entered: boolean, writtenPath?: string, arrayVerb = false, formLoad = false): void {
  const root = target.rootNode;
  const runtime = root.runtime;
  if (state.unpublished) {
    state.unpublished = false;
    changed = liveFields(state);
    entered = true;
  }
  const member = state.member;
  state.member = undefined;
  const reports = declarationReports(state);
  // Probe 6d: a form with resetInteraction predicates commits every operation (MODEL "Interaction": at each commit).
  if (!changed.length && !loadScope && !reports.length && !(state.compiled as any).hasReset) {
    // publishRecordOutcome.ts:84-96: a member that addressed or changed sources stages its screen facts.
    if (member && (member.addressedWrites.size || member.changedSlots.length)) stagePublication(createRecordDelivery(target, kind), member);
    else if (!runtime.batchDepth) publishSettlementEvents(root);
    return;
  }
  const delivery = createRecordDelivery(target, kind);
  if (loadScope) delivery.loadScopes.add(loadScope);
  if (loadScope && !entered && kind === FieldNodeWriteKind.Load) advanceLoadInteractionEpochs(loadScope, false, delivery);
  // Probe 6d, publishRecordOutcome.ts:105-110: a form reset (a load of scope formReset) advances the interaction epoch of
  // every record in the form and clears its presentation memos (clearMemos = input.kind === 'load'); a remount does not.
  if (formLoad) advanceLoadInteractionEpochs(loadScope, true, delivery);
  state.pub++;
  const g: any = state.compiled.graph;
  const form = state.form;
  let automatic: Map<string, string> | undefined;
  // Item 2 split (mount only, when the load-split script installs globalThis.__p5t): accumulators, no behaviour.
  const T = entered ? (globalThis as any).__p5t : undefined;
  const lap = T ? lapTimer(T) : undefined;
  // Probe 6b (gates): parents whose live children changed, and records created in this publication.
  let reshaped: Set<number> | undefined;
  let retired: any[] | undefined;
  let created: Set<number> | undefined;
  // Probe 6c: a form with arrays syncs its records with the core's instances first; publication then runs in the
  // layout preorder (the solved view's order, publishRecordReadings.ts:104).
  if ((state.compiled as any).hasArray) {
    reshaped = new Set();
    retired = [];
    const moved: number[] = [];
    const create = syncInstances(state, delivery, reshaped, retired, moved);
    for (const id of moved) member?.previousFields.set(id, { moved: true });
    const all = new Set(changed);
    for (const id of create) all.add(id);
    // publishRecordReadings.ts:104-160 publishes every live field; a moved record is published at its new path.
    for (const id of moved) all.add(id);
    for (const id of changed) if (form.kind[id] === ARRAY) reshaped.add(id);
    changed = [...all].filter((id) => form.live[id] || state.records[id]).sort(preorder(form));
  }
  for (const id of changed) {
    let node = state.records[id];
    if (lap) lap('pubOther');
    if (!form.live[id]) {
      // publishRecordReadings.ts:66-85: a field absent from the committed readings leaves: its record retires (detached,
      // its last reads kept) and exits; a later entry is a new lifetime with a new record. Suspension (lines 72-75)
      // applies only to a diagnostic publication whose committed baseline still holds the field, which the core has not.
      if (node && id !== 0) {
        retirePublishedChild(node, delivery, state.previousSnapshot ?? state.loadSnapshot);
        delivery.exitedNodes.add(node);
        (retired ??= []).push(node);
        state.records[id] = undefined;
        state.bound.delete(id);
        state.occurrenceOf.delete(node);
        (reshaped ??= new Set()).add(form.parent[id]);
      }
      continue;
    }
    const reading = readingOf(state, id);
    if (lap) lap('readings');
    let isNew = false;
    // Probe 6c: an item instance is bound by its array's item entry at its position (getItemEntries.ts:16-45) and gets
    // an item key (createPublishedChild.ts); bindSelectedTemplate takes the item flag (publishRecordReadings.ts:132-137).
    const up = form.parent[id];
    const isItem = up >= 0 && form.kind[up] === ARRAY;
    if (!node) {
      const parent = state.records[up];
      const entry = isItem ? getItemEntries(cbOf(form, up).bundles[form.local[up]].arrayNode, form.pos[id])[0] : reading.entry;
      node = createPublishedChild(parent, entry, isItem);
      state.records[id] = node;
      state.occurrenceOf.set(node, id);
      state.bound.add(id);
      state.recordGen[id] = form.gen[id];
      isNew = true;
      (created ??= new Set()).add(id);
      // recordInputScreenField / publishRecordReadings.ts:102-103: a lifetime with no binding before this member.
      member?.previousFields.set(id, undefined);
      if (!entered) (reshaped ??= new Set()).add(up).add(id);
    }
    if (entered || isNew) {
      bindSelectedTemplate(node, reading.selectedTemplate, isItem, reading.strategy);
      delivery.enteredNodes.add(node);
    }
    if (lap) lap('recordConstruction');
    // recordInputScreenField.ts:26-31: the published value changed in this member.
    if (member && !isNew && node.__value__ !== reading.value && !sameModelValue(node.__value__, reading.value)) member.changedValues.add(id);
    publishChangedField(state, node, id, reading, delivery);
    if (lap) lap('recordFields');
    if (form.markedAt[id] === form.operation && form.sourceAt[form.slot[id]] === form.operation) (automatic ??= new Map()).set(node.path, 'default');
  }
  const branch = (id: number) => form.kind[id] === OBJECT || form.kind[id] === ARRAY;
  if (entered)
    for (const id of changed) if (branch(id) && form.live[id])
      publishRecordChildren(state.records[id], liveChildren(state, id), delivery, true);
  if (reshaped) for (const id of reshaped) if (id >= 0 && branch(id) && form.live[id] && state.records[id])
    publishRecordChildren(state.records[id], liveChildren(state, id), delivery, true);
  // publishRecordReadings.ts:166: records that left follow their surviving parent's path.
  if (retired?.length) relocateRetiredRecords(retired);
  if (g.hasGate) publishInactiveValues(state);
  if (lap) lap('recordChildren');
  if (automatic) markAutomaticSources(delivery, automatic);
  // Probe 6d: resetInteraction predicates on the commit's readings (publishRecordOutcome.ts:141-155 applies the clears).
  if ((state.compiled as any).hasReset) {
    const scope = loadScope ? loadScope.path : undefined;
    const resetReports = publishInteractionResets(state, delivery, (id) => entered || created?.has(id) === true, scope);
    if (resetReports.length) reports.push(...resetReports);
  }
  // Probe 6c, publishRecordOutcome.ts:135-136: an array verb other than update moves held validator issues.
  if (arrayVerb) publishArrayValidationMoves(delivery);
  if (lap) lap('automaticMarks');
  // Probe 6b (allOf), publishRecordOutcome.ts:156-161: an empty type intersection on a changed record is reported as a
  // SharedNodeConflict failure, in occurrence preorder, unless the record already carried it and did not change.
  let conflicted: Map<any, any> | undefined;
  for (const id of changed) {
    if (!form.live[id]) { state.conflicts.delete(id); continue; }
    if (!cbOf(form, id).bundles[form.local[id]].hasTypeConflict) continue;
    (conflicted ??= new Map()).set(state.records[id], { hasTypeConflict: true, instance: id, rank: [id] });
  }
  if (conflicted || reports.length) {
    const before = state.conflicts;
    const conflicts = conflicted ? readTypeConflicts(delivery, conflicted, { fields: { get: (id: number) => before.has(id) ? { hasTypeConflict: true } : undefined } }) : [];
    recordOperationReports(delivery, reports, conflicts, (instance: number) => form.live[instance] ? [instance] : undefined);
    if (conflicted) for (const reading of conflicted.values()) before.add(reading.instance);
  }
  runtime.context = state.context;
  if (delivery.loadScopes.has(root)) runtime.loadBaseline = { value: root.__outputValue__ };
  runtime.commitNumber = (runtime.commitNumber ?? 0) + 1;
  // The misfit lamps take a reading lookup (plan section 1): candidates under a load scope are every record there.
  let written: Set<string> | undefined;
  if (writtenPath !== undefined) { written = state.written; written.clear(); written.add(writtenPath); }
  if (lap) lap('pubOther');
  publishMisfitReadings(delivery, state.lookup, written, automatic);
  if (lap) lap('misfitLamps');
  counters.events += delivery.changedNodes.size + delivery.enteredNodes.size + delivery.exitedNodes.size;
  stagePublication(delivery, member);
  if (lap) lap('events');
  if (conflicted || reports.length) throwUnclaimedOperationFailures(delivery);
}

/**
 * The core state of a root. Part 2, item 0 (rule: attachRecordSettlement.ts:13-32): a root whose first entry call is
 * not a mount loads its `runtime.loadSnapshot` into a fresh store at that call, publishing nothing; the operation's
 * publication then binds every live field, each record without a prior binding entering (publishRecordReadings.ts
 * 112-139: a field with no surviving record gets one and enters, the root included).
 */
/** The records of an object occurrence's live children, in declaration order (publishRecordChildren orders them). */
function liveChildren(state: CoreState, id: number): any[] {
  const { form } = state;
  const out: any[] = [];
  // Probe 6c: an array's children are its items in position order.
  if (form.kind[id] === ARRAY) {
    for (const x of form.items[id]) if (form.live[x] && state.records[x]) out.push(state.records[x]);
    return out;
  }
  const map = form.inst[id];
  for (const c of form.tmpl[id].children[form.local[id]]) if (form.live[map[c]] && state.records[map[c]]) out.push(state.records[map[c]]);
  return out;
}

/**
 * Probe 6b (gates), rewrite of publishInactiveRecords.ts:30-91 for object forms: a scalar source retained at an inactive
 * field is listed, as one frozen entry shared by every record from its nearest live ancestor up to the root
 * (lines 63-71); each live record publishes its list, keeping the previous list while its entries are the same.
 */
function publishInactiveValues(state: CoreState): void {
  const { form, compiled } = state;
  const lists = new Map<any, any[]>();
  const next = new Map<number, any>();
  // Probe 6c: by instance; a retired item instance (its item root not live under a live array) lists nothing.
  const count = (compiled as any).hasArray ? form.stored.length : compiled.fieldCount;
  for (let id = 1; id < count; id++) {
    if (form.live[id] || form.kind[id] !== LEAF || !isField(form, id)) continue;
    const slot = form.slot[id];
    const value = form.stored[slot];
    if (value === undefined) continue;
    let up = form.parent[id];
    let retiredItem = false;
    while (up >= 0 && !form.live[up]) { if (form.kind[form.parent[up]] === ARRAY) retiredItem = true; up = form.parent[up]; }
    if (up < 0 || retiredItem || !state.bound.has(up)) continue;
    const path = joinPointer(instancePath(form, id).map(String));
    const last = state.inactivePrev.get(slot);
    const entry = reuseInactiveEntry(last?.path === path ? last : undefined, path, value);
    next.set(slot, entry);
    for (let owner = state.records[up]; owner; owner = owner.__parent__) {
      const list = lists.get(owner);
      if (list) { if (!list.some((e) => e.path === path)) list.push(entry); }
      else lists.set(owner, [entry]);
    }
  }
  state.inactivePrev = next;
  for (let id = 0; id < count; id++) {
    const node = state.records[id];
    if (!node || !form.live[id]) continue;
    const list = reuseInactiveList(node.__inactiveValues__, lists.get(node) ?? EMPTY_IDS);
    if (list !== node.__inactiveValues__) node.__inactiveValues__ = list;
  }
}

function stateOf(root: any): CoreState {
  const state = root.runtime.settlementState;
  if (state === undefined) return attachState(root, root.runtime.loadSnapshot, true);
  if (!(state as any).form) throw new Error('unsupported: a settlement state of another engine');
  return state as CoreState;
}

/** Compiles the root's Blueprint, loads `value` into a core form and binds the state to the runtime. */
function attachState(root: any, raw: unknown, unpublished: boolean): CoreState {
  const runtime = root.runtime;
  // Part 2 R5 (MODEL 63, 65: caller input is copied once on entry, each own key read once): the load data is copied at
  // the edge before the core inspects it, where the product copies it (runRecordOperation.ts:31-37 for a mount,
  // attachRecordSettlement.ts:20-22 for a first non-mount call); a cyclic load stores no snapshot (line 31 there).
  const copied = copyCallerInput(raw, runtime.blueprint.root);
  const value = copied === CYCLIC_INPUT ? undefined : copied;
  const T = (globalThis as any).__p5t;
  const t0 = T ? performance.now() : 0;
  const compiled = compileBlueprint(runtime.blueprint);
  const t1 = T ? performance.now() : 0;
  const context = runtime.context ?? {};
  setGuardRuntime(runtime);
  const sink = (failures.sink = new Map());
  // Probe 6d: handlers that fire during this load see the form context and refuse public writes (bindHandlers).
  const scope: any = { context };
  bindHandlers(scope);
  runtime.refuseSettlementCallbackWrite = (path: string) => {
    if (scope.handlerActive === undefined) return false;
    (scope.callbackRefusals ??= []).push({ kind: 'handlerWriteRefused', path, rule: { schemaPath: scope.handlerActive } });
    return true;
  };
  const form = new Form(compiled.graph, value, { '@': context });
  if (T) { T.graphCompile = (T.graphCompile ?? 0) + t1 - t0; T.coreDefaults = (T.coreDefaults ?? 0) + performance.now() - t1; }
  const state: CoreState = {
    compiled, form, records: [root], occurrenceOf: new WeakMap([[root, 0]]), context,
    pub: 0, readingAt: [], readingPub: [], seenAt: [], written: new Set(), lookup: undefined as any, unpublished, conflicts: new Set(), inactivePrev: new Map(), loadSnapshot: value, selection: [],
    bound: new Set([0]), recordGen: [form.gen[0]], readField: undefined as any, failures: sink,
  };
  state.readField = (id: number) => readingOf(state, id);
  state.callbackRefusals = scope.callbackRefusals;
  bindHandlers(state);
  state.lookup = { get: (node: any) => { const id = state.occurrenceOf.get(node); return id === undefined ? undefined : readingOf(state, id); } };
  for (let id = 0; id < form.stored.length; id++) if (isField(form, id) && cbOf(form, id).selectors[form.local[id]]) state.selection[id] = selectionKey(cbOf(form, id), form.local[id], form.solved, form.inst[id]);
  runtime.settlementState = state;
  runtime.refuseSettlementCallbackWrite = (path: string) => {
    if (state.handlerActive === undefined) return false;
    (state.callbackRefusals ??= []).push({ kind: 'handlerWriteRefused', path, rule: { schemaPath: state.handlerActive } });
    return true;
  };
  runtime.loadSnapshot = new CoreLoadData(state);
  return state;
}

/** Every live field occurrence in occurrence order. */
function liveFields(state: CoreState): number[] {
  const all: number[] = [];
  const { form } = state;
  if (!(state.compiled as any).hasArray) {
    for (let id = 0; id < state.compiled.fieldCount; id++) if (form.live[id]) all.push(id);
    return all;
  }
  // Probe 6c: every live field instance, in the layout preorder.
  for (let id = 0; id < form.stored.length; id++) if (form.live[id] && isField(form, id)) all.push(id);
  return all.sort(preorder(form));
}

/** Opens one core operation: clears the touched-source journal and returns the operation stamp before it. */
function beginOperation(state: CoreState): number {
  const { form } = state;
  setGuardRuntime(state.records[0].runtime);
  failures.sink = state.failures = new Map();
  form.injectRefusals.length = 0;
  bindHandlers(state);
  form.sourceTouched.length = 0;
  form.sourceBefore.length = 0;
  counters.ops++;
  return form.operation;
}

/** Closes one core operation: the occurrences it changed, none when the core ran no operation. */
function finishOperation(state: CoreState, before: number): readonly number[] | null {
  const { form } = state;
  if (form.operation === before) return EMPTY_IDS;
  if (form.error) return null;
  return changedOccurrences(state);
}

/**
 * Item 2 (owner's decision: a failed operation changes nothing and reports). The core rolled the exhausted operation
 * back (E1, D-a); nothing is published and one BUDGET_EXCEEDED failure names the loop's members as participants with
 * their derived declarations, through the product's report path (recordOperationReports.ts:74-103, phase `solve`,
 * failure `loop` charged the settlement budget settlementBudget.ts:6), then thrown to a direct caller or kept by the
 * chain (throwUnclaimedOperationFailures.ts).
 */
function reportBudget(state: CoreState, target: any, kind: any): void {
  const { form, compiled } = state;
  const g: any = compiled.graph;
  const participants = (form.error as string[]).map((path) => {
    const id = g.byPointer.get(path)?.[0];
    return { path, schemaPath: id === undefined ? '' : compiled.derivedSchemaPath[id] ?? '' };
  });
  const delivery = createRecordDelivery(target, kind);
  // Probe 6d (operation.ts:637-654): the surviving declaration failures precede the budget report.
  recordOperationReports(delivery, [...declarationReports(state), { kind: 'budget', phase: 'solve', failure: { kind: 'loop', iterations: SETTLEMENT_BUDGET }, participants }], [], (instance: number) => form.live[instance] ? [instance] : undefined);
  stagePublication(delivery);
  throwUnclaimedOperationFailures(delivery);
}

const EMPTY_IDS: readonly number[] = Object.freeze([]);

export function settleFieldNodeMount(root: any, value: unknown, option: unknown): void {
  const runtime = root.runtime;
  if (runtime.disableAutomaticWrites || runtime.unsetOnInactive) throw new Error('unsupported: form options');
  // Probe 6d: a mount of a root that already holds a state is a load of scope `mount` (settleFieldNodeMount.ts:17-21).
  if (runtime.settlementState) return loadForm(root, value, option, false);
  const state = attachState(root, value, false);
  publishOutcome(state, root, FieldNodeWriteKind.Load, liveFields(state), root, true);
}

/**
 * Probe 6d: a whole-form load of the caller's data (runRecordOperation.ts:31-41 with input `{ kind: 'load', scope }`):
 * a form reset (scope formReset) or a mount of a root already attached (scope mount). MODEL 409: "A public form reset is
 * a load of the data its caller supplies"; MODEL 387: a load keeps the identity of an occurrence live before and after
 * at the same node type (the core keeps its occurrences; items are recreated from the new data, MODEL 411). The data is
 * copied once on entry (copyCallerInput, line 35); a cyclic load is refused and loads no data (prepareOperation.ts:91-93)
 * and warns at the root (queueWholeValueWarning). A root with no state yet attaches with the data, as
 * attachRecordSettlement.ts:20-21 does for a load. Publication follows publishRecordReadings.ts for a whole load
 * (lines 57-64, 135-136): every live record is published and enters; records whose field left retire with the
 * preceding load data and exit.
 */
function loadForm(root: any, value: unknown, option: unknown, formReset: boolean): void {
  const runtime = root.runtime;
  if (runtime.settlementState === undefined) {
    const state = attachState(root, value, false);
    publishOutcome(state, root, FieldNodeWriteKind.Load, liveFields(state), root, true, undefined, false, formReset);
    return;
  }
  const state = stateOf(root);
  const copied = copyCallerInput(value, runtime.blueprint.root);
  const data = copied === CYCLIC_INPUT ? undefined : copied;
  if (copied === CYCLIC_INPUT) queueWholeValueWarning(runtime, root.path);
  const before = beginOperation(state);
  // isAutomaticDisabled.ts:10-15: the call's DisableAutomaticWrites flag holds automatic writers for this load.
  state.form.load(data, (Number(option) & WriteOption.DisableAutomaticWrites) !== 0);
  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, root, FieldNodeWriteKind.Load);
  state.previousSnapshot = state.loadSnapshot;
  state.loadSnapshot = data;
  openMember(state, new Map([['', true]]));
  const all = new Set<number>(changed);
  for (const id of liveFields(state)) all.add(id);
  const ids = [...all];
  try {
    publishOutcome(state, root, FieldNodeWriteKind.Load, (state.compiled as any).hasArray ? ids : ids.sort(ascending), root, true, undefined, false, formReset);
  } finally {
    state.previousSnapshot = undefined;
  }
}

export function settleFieldNodeValue(node: any, input: unknown, option: any, kind: any, lifetime?: unknown): void {
  const root = node.rootNode;
  const state = stateOf(root);
  const id = state.occurrenceOf.get(node);
  // readDetachedOutcome.ts:12-31, runRecordOperation.ts:49-62: a held record whose lifetime ended is refused and
  // nothing is published (the write chain already warned, refuseDetachedWrite.ts).
  if (id === undefined && node.isDetached) return;
  if (id === undefined) throw new Error('unsupported: write to an unbound record');
  const value = typeof input === 'function' ? (input as (v: unknown) => unknown)(node.__value__) : input;
  const before = beginOperation(state);
  // R2 (MODEL 278): a merge writes the keys its patch names only (Form.merge).
  // Probe 6c, isAutomaticDisabled.ts:10-15: the call's DisableAutomaticWrites flag holds automatic writers for this
  // input (core E2); the form-wide default is routed (`disableAutomaticWrites`), so the fallback is false.
  const manual = (Number(option) & WriteOption.DisableAutomaticWrites) !== 0;
  if (isMergeWrite(option)) state.form.merge(id, value, manual);
  else state.form.write(id, value, manual);
  // R1 (MODEL 65): a refused cyclic input reports one NON_JSON_WHOLE_VALUE at its address (queueWholeValueWarning.ts).
  if (state.form.refusedInput) queueWholeValueWarning(root.runtime, node.path);
  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, node, kind);
  // operation.ts:217-222 (readInputEmission after the caller write): a merge emits its target's installed source with
  // the retained members (the core's assembled source after the operation); a whole write emits what it wrote.
  if (kind === FieldNodeWriteKind.Input) recordInputEmission(node, isMergeWrite(option) ? state.form.sourceOf(id) : value, lifetime);
  openMember(state, addressed(node, value, isMergeWrite(option)), lifetime && kind === FieldNodeWriteKind.Input ? { instance: id, lifetime } : undefined);
  publishOutcome(state, node, kind, changed, undefined, false, node.path);
}

export function settleFieldNodeContext(root: any, context: Readonly<Record<string, unknown>>): void {
  const state = stateOf(root);
  state.context = context;
  const before = beginOperation(state);
  state.form.setContext({ '@': context });
  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, root, FieldNodeWriteKind.Automatic);
  openMember(state, new Map());
  publishOutcome(state, root, FieldNodeWriteKind.Automatic, changed, undefined, false);
}

export function settleFieldNodeSubtreeReset(node: any, _option: unknown): void {
  const state = stateOf(node.rootNode);
  const id = state.occurrenceOf.get(node);
  if (id === undefined && node.isDetached) return;
  if (id === undefined) throw new Error('unsupported: reset of an unbound record');
  const before = beginOperation(state);
  state.form.resetSubtree(id);
  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, node, FieldNodeWriteKind.Load);
  openMember(state, new Map([[node.path, true]]));
  publishOutcome(state, node, FieldNodeWriteKind.Load, changed, node, false);
}

export function settleFieldNodeInteraction(node: any, patch?: unknown): void {
  // settleFieldNodeInteraction.ts:16 attaches the root's store first.
  stateOf(node.rootNode);
  publishInteractionPatch(node, undefined, patch);
}

export function settleFieldNodeFormReset(root: any, value: unknown, option: unknown): void {
  if (root.runtime.disableAutomaticWrites || root.runtime.unsetOnInactive) throw new Error('unsupported: form options');
  loadForm(root, value, option, true);
}

/**
 * Probe 6c: one array verb (settleFieldNodeItems.ts:16-49). A record whose field is not a branch array is refused by
 * rejectArrayOperation (ARRAY_METHOD_ON_NON_ARRAY, MODEL 86). The verb runs as one core operation; an index outside the
 * extent, or a pop, remove or clear at zero extent, changes nothing (applyListEdit.ts:53-58, 66-77). Results:
 * push and insert return the array's length (readArrayLength.ts), remove and pop the removed item's reading,
 * update the updated item's reading (readArrayResult.ts), clear nothing.
 */
export function settleFieldNodeItems(node: any, edit: any): unknown {
  const root = node.rootNode;
  const state = stateOf(root);
  const { form } = state;
  const id = state.occurrenceOf.get(node);
  if (id === undefined) throw new Error(node.isDetached ? 'unsupported: array verb through a detached record' : 'unsupported: array verb on an unbound record');
  if (form.kind[id] !== ARRAY || !form.live[id]) return rejectArrayOperation(node, edit);
  const items: number[] = form.items[id];
  const length = items.length;
  const before = beginOperation(state);
  let result: unknown;
  let target = id;
  switch (edit.kind) {
    case 'push':
    case 'insert': {
      const index = edit.kind === 'push' ? length : edit.index;
      if (!Number.isInteger(index) || index < 0 || index > length) break;
      // MODEL 63, 65 (R1, R4): the inserted value is copied once on entry (each own key read once); a value holding a
      // container that is its own ancestor is refused whole and reported at the array's address.
      const value = copyCallerInput(edit.value, cbOf(form, id).bundles[form.local[id]].arrayNode.item);
      if (value === CYCLIC_INPUT) { queueWholeValueWarning(root.runtime, node.path); break; }
      form.insert(id, index, value);
      break;
    }
    case 'pop':
    case 'remove': {
      const index = edit.kind === 'pop' ? length - 1 : edit.index;
      if (!Number.isInteger(index) || index < 0 || index >= length) break;
      result = form.published[items[index]];
      form.remove(id, index);
      break;
    }
    case 'clear':
      form.clear(id);
      break;
    case 'update': {
      const index = edit.index;
      // planArrayWrites.ts:141-147: an update outside the extent writes nothing and returns nothing.
      if (!Number.isInteger(index) || index < 0 || index >= length) { target = -1; break; }
      target = items[index];
      form.write(target, edit.value);
      break;
    }
    default:
      throw new Error(`unsupported: array verb ${edit.kind}`);
  }
  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, node, FieldNodeWriteKind.CallerReplace);
  openMember(state, new Map([[node.path, true]]));
  publishOutcome(state, node, FieldNodeWriteKind.CallerReplace, changed, undefined, false, node.path, edit.kind !== 'update');
  if (edit.kind === 'push' || edit.kind === 'insert') return readArrayLength(node);
  if (edit.kind === 'update') return target < 0 ? undefined : form.published[target];
  return result;
}
