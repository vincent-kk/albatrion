// Probe 5: the core's static graph compiled from the product's Blueprint (not from the raw schema), for the first
// slice: object branches and scalar fields, `default`, `controls.derived`, the flags `visible`, `readOnly`,
// `disabled`, `required`, context reads. Anything else throws "unsupported" (the static routing list).
// Facets that are static in the slice (one binding per address, no gate) are compiled here once per address
// ("bundle": template, selectedTemplate, strategy, entry, effectiveSchema, types, hasTypeConflict,
// selectedDeclarationIds, isRequired, settings, static flag parts). Rules cite MODEL.md lines.
import * as coreNs from '../engine.ts';
const core = (coreNs as any).default ?? coreNs;
type Graph = any;
const {
  finalize, OBJECT, LEAF, FLAG, CONTEXT, ARRAY,
  K_STRING, K_NUMBER, K_BOOLEAN, K_NULL, K_OBJECT, K_ARRAY,
  NT_OBJECT, NT_STRING, NT_NUMBER, NT_BOOLEAN, NT_NULL, NT_UNION, NT_ARRAY, GATE,
} = core as any;
import {
  mergeEffectiveSchema,
  selectFacetDeclarations,
} from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/blueprint/index.ts';

const E = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine';
const { getHostDerived } = await import(`${E}/utils/cache/derivedRecords.ts`);
const { sameValue } = await import(`${E}/utils/compute/sameValue.ts`);
const { getItemEntries } = await import(`${E}/blueprint/index.ts`);

export const counters = { cells: 0, records: 0, readings: 0, events: 0, ops: 0 };

/** The static facts of one address (MODEL 110-116), fixed at compile because the slice has no gate. */
export interface Bundle {
  template: any;
  selectedTemplate: any;
  strategy: 'branch' | 'terminal';
  entry: any;
  effectiveSchema: any;
  types: readonly string[];
  hasTypeConflict: boolean;
  selectedDeclarationIds: readonly number[];
  isRequired: boolean;
  settings: { default?: { declaration: number; value: unknown }; derived?: number; projection: unknown };
  /** Static flag parts (MODEL 112, 114, 116): booleans and `readOnly: true`; expression flags are cells. */
  flags: { visible: boolean; readOnly: boolean; disabled: boolean };
  /** Flag cells of this field by key (-1 when the flag has no expression). */
  flagCells: { visible: number; readOnly: number; disabled: number };
  derivedDeclaration?: number;
  /** Probe 6c: the Blueprint array template of an array occurrence (getItemEntries binds its items). */
  arrayNode?: any;
}

/**
 * Probe 6c: the per-graph part of the compiled form, attached to each core graph as `g.cb` (the form's graph and every
 * item template graph): bundles, selectors and derived schema paths by local id, and the number of field locals (fields
 * are the first locals of a graph; flags, gates and the context slot follow).
 */
export interface GraphBundles {
  bundles: Bundle[];
  selectors: (Selector | undefined)[];
  derivedSchemaPath: string[];
  fieldCount: number;
  /** The graph these bundles belong to and the Blueprint merge options (selectionBundle, requiredUnder). */
  graph: any;
  options: any;
}

const NO_IDS: number[] = Object.freeze([]) as unknown as number[];
const NO_CELLS: Bundle['flagCells'] = Object.freeze({ visible: -1, readOnly: -1, disabled: -1 });
const NO_SETTINGS: Bundle['settings'] = Object.freeze({ projection: undefined }) as Bundle['settings'];

/** Probe 6b: the declarations of an address gated differently, their gate occurrences (-1: ungated) and bundles by selection. */
export interface Selector { decls: any[]; gates: number[]; cache: Map<string, Bundle>; template: any; key: string }

export interface Compiled {
  selectors: (Selector | undefined)[];
  options: any;
  /** Item 2: the authored location of each derived declaration by occurrence (budget participants). */
  derivedSchemaPath: string[];
  graph: Graph;
  bundles: Bundle[];
  /** Occurrence of each slot (one per address in the slice). */
  slotOwner: number[];
  contextSlot: number;
  fieldCount: number;
  /** Probe 5c R1: a field's path tokens and reading context, built on first read and kept (fixed per occurrence in the slice). */
  paths: (string[] | undefined)[];
  contexts: (object | undefined)[];
}

/**
 * Probe 6b (`if` gates): the guard of the root being operated on. Set by the entries (setGuardRuntime) before every core
 * operation of a root; a compiled `if` gate calls it (compiled graphs are shared by blueprint, guards are per runtime).
 */
export const guard: { predicate?: (condition: unknown, value: unknown, gate: unknown) => unknown } = {};
const { readFieldNodeGuard } = await import(`${E}/validation/index.ts`);
export function setGuardRuntime(runtime: any): void {
  guard.predicate = runtime.validator === undefined ? undefined : (_condition, value, gate) => {
    const result: unknown = readFieldNodeGuard(runtime, gate)?.(value);
    if (result !== undefined && typeof result !== 'boolean') throw new TypeError(`Guard at ${(gate as any).schemaPath} did not return a boolean`);
    return result;
  };
}
/**
 * Probe 6d (MODEL "A declaration that throws"): one report per declaration occurrence, carrying its latest cause; a
 * later successful evaluation of the same occurrence in the same operation removes it. The entries bind a fresh sink
 * per operation (compiled graphs are shared by blueprint, so the sink is per operation, like the guard). A compiled
 * expression records its evaluations here and rethrows, so the core keeps its own rule for the value (held value,
 * flag or gate off). The key is the occurrence: the authored clause or expression at its host (for a condition clause,
 * the clause at its evaluation occurrence, so `then` and `else` of one `if` share one report); the report fields follow
 * the product's evaluators: evaluateCondition.ts:111-129, evaluateFlag.ts:64-72, evaluateDerived.ts:125-138.
 */
export interface FailureMeta {
  readonly key: string;
  readonly code: 'guard' | 'expression';
  readonly message: string;
  readonly pointer: string;
  readonly declaration: string;
  readonly reporting: { readonly id: number; readonly order: readonly number[] } | undefined;
}
export const failures: { sink?: Map<string, { meta: FailureMeta; cause: unknown } | undefined> } = {};
function watched<T>(meta: FailureMeta, run: () => T): T {
  try {
    const value = run();
    const sink = failures.sink;
    if (sink?.has(meta.key)) sink.set(meta.key, undefined);
    return value;
  } catch (cause) {
    failures.sink?.set(meta.key, { meta, cause });
    throw cause;
  }
}
const reportingOf = (decl: any) => (decl ? { id: decl.id, order: decl.order } : undefined);

/** An `if` condition the core reads by name: an object of `properties` and `required` only (core L8). */
const isNamedCondition = (c: any): boolean =>
  c !== null && typeof c === 'object' && !Array.isArray(c) && Object.keys(c).every((k) => k === 'properties' || k === 'required')
  && (c.required === undefined || (Array.isArray(c.required) && c.required.every((r: unknown) => typeof r === 'string')));
const conditionNames = (c: any): string[] => [...new Set([...Object.keys(c.properties ?? {}), ...(c.required ?? [])])];

/** Probe 6b: the selection of an address under the solved gates, as a key of '1' (selected) and '0' per declaration. */
export function selectionKey(c: Pick<Compiled, 'selectors'>, id: number, solved: unknown[], map?: number[]): string | undefined {
  const sel = c.selectors[id];
  if (!sel) return undefined;
  let key = '';
  // Probe 6c: `id` is local to its graph; `map` (the instance's map) gives the gate's instance (identity at the form).
  for (const x of sel.gates) key += x < 0 || solved[map ? map[x] : x] === true ? '1' : '0';
  return key;
}

/**
 * Probe 6b: the bundle of an address under its current selection (MODEL 99-100: only selected contributions supply
 * facets): the Blueprint's facet selection and merge over the selected declarations (selectFacetDeclarations,
 * mergeEffectiveSchema), the static parts kept (compileBlueprint refuses a gated declaration that changes them).
 */
export function selectionBundle(c: Pick<Compiled, 'selectors' | 'bundles' | 'options'>, id: number, solved: unknown[], map?: number[]): Bundle {
  const sel = c.selectors[id];
  const base = c.bundles[id];
  if (!sel) return base;
  const key = selectionKey(c, id, solved, map)!;
  const hit = sel.cache.get(key);
  if (hit) return hit;
  const chosen = sel.decls.filter((_: any, i: number) => key[i] === '1');
  if (!chosen.length) { sel.cache.set(key, base); return base; }
  const facets = selectFacetDeclarations(chosen);
  const firstTyped = facets.find((f: any) => f.ownTypes !== undefined) ?? base;
  const merged = mergeEffectiveSchema(sel.template, [], c.options, undefined, facets);
  const bundle: Bundle = {
    ...base,
    selectedTemplate: sel.template.declarationRows?.get(firstTyped.id) ?? sel.template,
    effectiveSchema: merged,
    hasTypeConflict: merged.hasTypeConflict,
    selectedDeclarationIds: facets.map((f: any) => f.id),
  };
  sel.cache.set(key, bundle);
  return bundle;
}

/** Probe 6b: `required` of a child under its parent's current selection (projectField.ts:274, isRequiredChild.ts). */
export function requiredUnder(c: Pick<Compiled, 'selectors' | 'bundles' | 'options' | 'graph'>, id: number, solved: unknown[], map?: number[]): boolean {
  const g: any = c.graph;
  const up = g.parent[id];
  if (up < 0 || !c.selectors[up]) return c.bundles[id].isRequired;
  const pb = selectionBundle(c, up, solved, map);
  const req = pb.effectiveSchema.schema?.required;
  return pb.strategy === 'branch' && Array.isArray(req) && req.includes(g.key[id]);
}

const unsupported = (m: string): never => {
  throw new Error(`unsupported: ${m}`);
};

const KIND_BITS: Record<string, number> = { string: K_STRING, number: K_NUMBER, integer: K_NUMBER, boolean: K_BOOLEAN, null: K_NULL, object: K_OBJECT, array: K_ARRAY };
const NODE_TYPE: Record<number, number> = { [K_STRING]: NT_STRING, [K_NUMBER]: NT_NUMBER, [K_BOOLEAN]: NT_BOOLEAN, [K_NULL]: NT_NULL, [K_OBJECT]: NT_OBJECT, [K_ARRAY]: NT_ARRAY };

/** Resolve an authored dependency against its host path (absolute, or `..` / `.` relative to the host field). */
function resolvePath(host: string, dep: string): string {
  if (dep.startsWith('/')) return dep;
  const out = host === '' ? [] : host.slice(1).split('/');
  for (const t of dep.split('/')) {
    if (t === '..') out.pop();
    else if (t !== '.' && t !== '') out.push(t);
  }
  return out.length ? '/' + out.join('/') : '';
}

const cache = new WeakMap<object, Compiled>();
/** Probe 6c: the array templates whose item templates are being compiled (a recursive reference across item graphs). */
const building = new Set<object>();
/** Whether a declaration's `properties` names a child (own key; readChildControlDeclarations.ts:65-68). */
const isNamed = (schema: any, name: string): boolean =>
  !!schema && typeof schema.properties === 'object' && schema.properties !== null && Object.prototype.hasOwnProperty.call(schema.properties, name);
// Probe 5c R5 (rule): the slice's routing lists and the shared flag parts are invariant, so they are module constants
// and an index by bits, not lists and string keys built per declaration or per field.
const SLICE_CONTROLS = ['derived', 'visible', 'readOnly', 'disabled', 'active', 'discriminator', 'resetInteraction', 'injectTo'];
// Probe 6b: `allOf` is not listed: the Blueprint lifts its fragments into overlay declarations at the host and
// declarations at the children (PropertyDeclaration.role/scope, types/node.ts:84-91), which the per-declaration checks
// below judge like any other declaration (MODEL 99-101: every eligible contribution supplies facets).
// Probe 6b: `if`, `oneOf` and `anyOf` are judged per declaration too: the Blueprint lifts a discriminated union and an
// `if`/`then`/`else` into conjunctive declarations gated by `discriminator` and `if` gates (types/node.ts:46-66), and a
// plain disjunction into declarations of context `declaration`, which keep their name below.
// Probe 6b: `$ref` is not listed: the Blueprint shares the referenced template and binds the referring host's and the
// target's contributions as declarations of each edge (BlueprintChildEntry, types/node.ts:205-215; isInherited marks
// the target's body as an overlay of the referring declaration).
const OUTSIDE_SLICE = ['items', 'prefixItems'];
// Probe 6c: an array template takes `items` (its one item template); `prefixItems` (tuples) stays outside.
const OUTSIDE_ARRAY = ['prefixItems', 'additionalItems'];
// Probe 6 routing: output options the slice does not implement (MODEL Output: terminal, omitEmpty, propertyOrder...).
const OUTPUT_OPTIONS = ['terminal', 'omitEmpty', 'omitTrailingEmpty', 'trim', 'propertyOrder'];
const FLAG_KEYS = ['visible', 'readOnly', 'disabled'] as const;

/** Probe 6d: the entries' handler invocation, bound per operation like the guard (compiled graphs are shared). */
export const injects: { call?: (handler: any, value: unknown, ctx: any, schemaPath: string) => unknown } = {};
const { readInjectHandler } = await import(`${E}/settle/solve/utils/view/readInjectHandler.ts`);

/** Probe 6d: set while compiling a blueprint when some field attaches a resetInteraction predicate. */
const resetSeen = { value: false };

export function compileBlueprint(bp: any): Compiled {
  const hit = cache.get(bp);
  if (hit) return hit;
  const options = { mode: 'runtime', isAtomic: bp.isAtomic };
  // Probe 6c: expressions bound in some graph (an expression whose host is in no graph is unsupported, as before).
  const bound = new Set<any>();
  building.clear();
  resetSeen.value = false;
  const top = buildGraph(bp, options, bp.root, undefined, '', 0, null, bound);
  for (const e of bp.expressions) if (e.key !== 'active' && !bound.has(e)) unsupported(`expression host ${e.hostPath}`);
  const g = top.g;
  // The formula's reads are by local id; `[...new Set]` above keeps the first index of each, but the adapter reads by
  // id, so duplicates are harmless. Ranks, readers and produced containers come from the core's own finalize.
  try {
    finalize(g as Graph, false, new Set());
  } catch (error) {
    if (error instanceof Error && /^refused: gate loop/.test(error.message)) unsupported(`gate loop (${error.message.slice(18, 80)})`);
    throw error;
  }
  const slotOwner: number[] = [];
  for (let id = 0; id < g.count; id++) slotOwner[g.slot[id]] = id;
  const compiled = { hasReset: resetSeen.value, graph: g as Graph, bundles: top.cb.bundles, slotOwner, contextSlot: top.contextSlot, fieldCount: top.cb.fieldCount, paths: [], contexts: [], selectors: top.cb.selectors, options, derivedSchemaPath: top.cb.derivedSchemaPath, hasArray: top.hasArray };
  cache.set(bp, compiled);
  return compiled;
}

/**
 * Probe 6c: one core graph from a Blueprint template: the form's graph (level 0, `outer` null) or an item template's
 * graph (core compileGraph's scheme: pointers below `${array pointer}/*`, which is the Blueprint's template path for
 * items, types/node.ts:151-152; a read outside the template is an external, local index count + e, resolved through
 * `outer` in the enclosing graph, core Graph.externals). Item templates compile after their graph is complete.
 */
function buildGraph(bp: any, options: any, rootTemplate: any, rootEntry: any, prefix: string, level: number, outer: ((abs: string, what: string) => number) | null, bound: Set<any>): { g: any; cb: GraphBundles; contextSlot: number; hasArray: boolean } {
  const g: any = {
    count: 0, pointer: [], parent: [], key: [], kind: [], depth: [], maxDepth: 0, slot: [], children: [], childByKey: [],
    byPointer: new Map(), defaults: [], groupDefault: [], formula: [], reads: [], readers: [], rank: [], flagOf: [], owner: [],
    ownGate: [], branchGates: [], gated: [], contextSlots: [], level, template: [], externals: [], outer, view: [],
    loopOf: [], loops: [], inject: [], produced: [], keyed: [], hasLoop: false, accept: [], ntype: [], hasGate: false, hasDefault: false,
    unset: [], inactiveValue: [], hasInactiveValue: [], twinsBefore: [], twinsAfter: [], members: [], groups: [],
    // Probe 6 merge: graph columns the computation line added (tuples T1, virtual-group listeners V8, cross loops X1, B1).
    prefix: [], memberGroups: [], xmember: [], hasInject: false,
  };
  const bundles: Bundle[] = [];
  // Probe 5b item 4: per-field allocations shared where every field holds the same immutable content (frozen, so a
  // write into a shared one throws instead of leaking): empty graph lists, flag parts, unassigned flag cells, settings
  // without a derived declaration, type lists.
  const flagParts: (Bundle['flags'] | undefined)[] = [];
  const typeLists = new Map<string, readonly string[]>();
  const add = (kind: number, pointer: string, key: string, up: number, d: number) => {
    const id = g.count++;
    g.slot.push(id); g.pointer.push(pointer); g.key.push(key); g.kind.push(kind); g.parent.push(up); g.depth.push(d);
    g.children.push(kind === OBJECT ? [] : NO_IDS); g.childByKey.push(kind === OBJECT ? new Map() : null); g.defaults.push(undefined); g.groupDefault.push(null);
    g.flagOf.push(-1); g.owner.push(-1); g.ownGate.push(-1); g.branchGates.push(null); g.gated.push(NO_IDS); g.template.push(null);
    g.inject.push(null); g.accept.push(0); g.ntype.push(-1); g.unset.push(undefined); g.twinsBefore.push(null); g.twinsAfter.push(null);
    g.members.push(null); g.groups.push(NO_IDS); g.inactiveValue.push(undefined); g.hasInactiveValue.push(false);
    g.formula.push(null); g.reads.push(NO_IDS); g.keyed.push(false);
    g.prefix.push(null); g.memberGroups.push(NO_IDS);
    return id;
  };
  // Probe 6c: array occurrences of this graph with their Blueprint array template, compiled after the graph.
  const arrays: [number, any, string][] = [];
  let hasArray = false;
  // Probe 6c: externals. Before the graph is sealed (its own flags and gates still being added), a read outside it is
  // encoded -(e + 1) and every read list is remapped to count + e once sealed; afterwards (item templates being
  // compiled) it is count + e directly.
  let sealed = false;
  const readLists: number[][] = [];
  const external = (enclosing: number): number => {
    let at = g.externals.indexOf(enclosing);
    if (at < 0) at = g.externals.push(enclosing) - 1;
    return sealed ? g.count + at : -(at + 1);
  };
  let contextSlot = -1;
  const locate = (abs: string, what: string): number => {
    if (abs === '@') return level === 0 ? contextSlot : external(outer!('@', what));
    const t = g.byPointer.get(abs);
    if (t) return t[0];
    if (outer && !(abs + '/').startsWith(prefix + '/')) return external(outer(abs, what));
    return unsupported(`dependency ${what}`);
  };
  const track = (list: number[]): number[] => (readLists.push(list), list);
  // Probe 6b, gate.active: the admission gates of each field occurrence, resolved after the visit (gate occurrences
  // need the host occurrence and the expression's dependencies): [occurrence, pointer, gate list per structural declaration].
  const admissions: [number, string, any[][]][] = [];
  const selectors: (Selector | undefined)[] = [];
  const derivedSchemaPath: string[] = [];
  // Probe 6b (allOf): declarations by id, and the host declarations of each object occurrence (fragment controls).
  const declById = new Map<number, any>();
  const injectBundles: any[] = [];
  const occByTemplate = new Map<string, number[]>();
  /** Templates on the current property path: reaching one again is a recursive reference. */
  const onPath = new Set<object>();
  const visit = (template: any, entry: any, pointer: string, key: string, up: number, d: number, parentBundle: Bundle | undefined, parentOwn: any[] = []) => {
    // Probe 6b: a `union` template of scalar kinds is a value field accepting each kind (core T1, NT_UNION); a union with
    // a container kind keeps its name below (c2 "container unions").
    if (template.kind === 'virtual') unsupported(`${template.kind} at ${pointer || '/'}`);
    // Probe 6c: an array template is an array occurrence with one item template (`item`); folds and tuples keep names.
    const isArrayTemplate = template.kind === 'array';
    if (isArrayTemplate && !template.item) unsupported(`array without an item template at ${pointer || '/'}`);
    // A template that materializes its children on demand is a recursive reference: c2 "recursion through properties".
    if (template.materializeChildren || onPath.has(template)) unsupported(`recursive reference at ${pointer || '/'}`);
    if (template.itemCandidates || template.prefixItems) unsupported(`templates at ${pointer || '/'}`);
    // MODEL 110: in the slice every declaration is ungated and eligible; the selected set is the own declarations.
    const own: any[] = entry?.declarations ?? template.declarations;
    for (const decl of own) {
      declById.set(decl.id, decl);
      // Probe 6 routing: the first reason named (gate kind, child active gates, inheritance, declaration context).
      // Probe 6b: `active` gates reached through property edges are connected; other kinds and edges keep their names.
      for (const gate of decl.gates) {
        if (gate.kind === 'if' && !isNamedCondition(gate.condition)) unsupported(`whole-host if at ${pointer || '/'}`);
        for (const edge of gate.hostEdges) if (edge !== 'property') unsupported(`gate edge ${edge} at ${pointer || '/'}`);
        if (gate.appliesWhen?.length) unsupported(`childActive at ${pointer || '/'}`);
      }
      if (decl.childActiveGates) unsupported(`childActive at ${pointer || '/'}`);
      // A discriminator tag lift admits its address and supplies no facets (types/node.ts:94-95): kept. A plain
      // disjunction (context `declaration`) selects without validation: c2 "Selection and facets", kept by its keyword.
      if (decl.context !== 'conjunction' && !(decl.isAdmissionOnly && !decl.gates.length)) {
        const kw = /\/(oneOf|anyOf)\//.exec(decl.schemaPath)?.[1];
        unsupported(kw ? `${kw} at ${pointer || '/'}` : `declaration context ${decl.context} at ${pointer || '/'}`);
      }
      const controls = decl.schema?.controls;
      if (controls && typeof controls === 'object')
        for (const k of Object.keys(controls)) if (!SLICE_CONTROLS.includes(k)) unsupported(`control ${k} at ${pointer || '/'}`);
      for (const k of isArrayTemplate ? OUTSIDE_ARRAY : OUTSIDE_SLICE) if (decl.schema && k in decl.schema) unsupported(`${k} at ${pointer || '/'}`);
      const opts = decl.schema?.options;
      if (opts && typeof opts === 'object' && !Array.isArray(opts))
        for (const k of OUTPUT_OPTIONS) if (opts[k] !== undefined) unsupported(`options.${k} at ${pointer || '/'}`);
    }
    // MODEL 99-100: a gated declaration supplies facets only while selected. Where the declarations of an address are
    // gated differently, the effective schema, the selected declarations and the required names are taken per selection
    // (selectionBundle below, through the Blueprint's own merge). A gated declaration that would change what the core
    // computes (kind, default, a control) keeps the name: c2 "per-key last-wins across selected declarations".
    const gatesKey = (d: any) => d.gates.map((x: any) => x.schemaPath).join('|');
    const isMixed = own.some((d: any) => d.gates.length) && own.some((d: any) => gatesKey(d) !== gatesKey(own[0]));
    if (isMixed) for (const d of own) {
      if (!d.gates.length) continue;
      const c = d.schema?.controls;
      const controlKeys = c && typeof c === 'object' ? Object.keys(c).filter((k) => k !== 'active') : [];
      const firstTypes = own.find((x: any) => x.ownTypes !== undefined)?.ownTypes;
      if (controlKeys.length || (d.schema && 'default' in d.schema) || d.schema?.readOnly !== undefined || d.strategyVote !== undefined && d.strategyVote !== 'branch'
        || (d.ownTypes !== undefined && (firstTypes === undefined || d.ownTypes.join(',') !== firstTypes.join(','))))
        unsupported(`gate facets at ${pointer || '/'}`);
    }
    const selected = own;
    // Probe 5c R3 (item 2a, rule): the Blueprint already merged the effective schema of an address with one owned,
    // ungated, conjunction declaration of role `declaration` and scope `node` (buildNodes.ts:151-172, stored as the
    // node's `defaultEffectiveSchema`, which mergeEffectiveSchema.ts:36-47 itself returns). For such an address the
    // selected facets are that one declaration (selectFacetDeclarations.ts:13-21, when it is not admission-only), so the
    // merge is the Blueprint's: reuse its record. It does not apply when the address has several owned declarations, a
    // gate, an admission-only declaration, an `isAtomic` predicate, or no stored record (nullable, `pattern`, array-valued
    // `type`, a validation-only or fragment declaration); those take the full merge below. Check A runs both and counts.
    const stored = own.length === 1 && !own[0].isAdmissionOnly && options.isAtomic === undefined
      ? getHostDerived(template).defaultEffectiveSchema : undefined;
    const facets: any[] = stored !== undefined ? own : selectFacetDeclarations(selected);
    const firstTyped = facets.find((f) => f.ownTypes !== undefined);
    if (!firstTyped) unsupported(`untyped address ${pointer || '/'}`);
    // MODEL 112: the first selected declaration supplying a kind supplies the row; later ones narrow (none here).
    const merged = stored ?? mergeEffectiveSchema(template, [], options, undefined, facets);
    const verify = (globalThis as any).__p5verifyMerge;
    if (verify && stored !== undefined) {
      verify.reused++;
      const full = mergeEffectiveSchema(template, [], options, undefined, selectFacetDeclarations(selected));
      const fullFacets = selectFacetDeclarations(selected);
      if (!sameValue(full.schema, stored.schema) || full.hasTypeConflict !== stored.hasTypeConflict || fullFacets.length !== 1 || fullFacets[0] !== own[0]) verify.mismatches++;
    }
    const schema = merged.schema;
    // c2 report, "Not implemented" (Selection and facets): const/enum type evidence. A conflict decided by a
    // declaration whose kind comes from a literal rather than `type` keeps a name.
    if (merged.hasTypeConflict && facets.some((f: any) => f.ownTypes !== undefined && f.schema?.type === undefined))
      unsupported(`literal kind evidence at ${pointer || '/'}`);
    // Types (MODEL 112): the merged `type`, `integer` kept as authored, `nullable: true` adds null.
    const listed: string[] = Array.isArray(schema.type) ? [...schema.type] : schema.type === undefined ? [] : [schema.type];
    if (schema.nullable === true && !listed.includes('null')) listed.push('null');
    const typeKey = listed.join(',');
    const types = typeLists.get(typeKey) ?? (typeLists.set(typeKey, Object.freeze(listed)), typeLists.get(typeKey)!);
    if (types.length === 0) unsupported(`no type at ${pointer || '/'}`);
    let mask = 0;
    for (const t of types) mask |= KIND_BITS[t] ?? unsupported(`type ${t} at ${pointer || '/'}`);
    const rest = mask & ~K_NULL || mask;
    if ((rest & (rest - 1)) !== 0 && (rest & (K_OBJECT | K_ARRAY)) !== 0) unsupported(`union at ${pointer || '/'}`);
    const isObject = rest === K_OBJECT;
    if (isObject && mask !== rest) unsupported(`nullable object at ${pointer || '/'}`);
    const isArray = rest === K_ARRAY;
    if (isArray && mask !== rest) unsupported(`nullable array at ${pointer || '/'}`);
    if (isArray !== isArrayTemplate) unsupported(`array kind and template differ at ${pointer || '/'}`);
    // MODEL 112: strategy vote on an object row; a scalar is terminal.
    let strategy: 'branch' | 'terminal' = 'terminal';
    if (isObject) {
      const votes = facets.map((f) => f.strategyVote).filter((v) => v !== undefined);
      strategy = votes.includes('terminal') && !votes.includes('branch') ? 'terminal' : 'branch';
      if (strategy === 'terminal') unsupported(`terminal object at ${pointer || '/'}`);
    }
    if (isArray) {
      const votes = facets.map((f) => f.strategyVote).filter((v) => v !== undefined);
      if (votes.includes('terminal')) unsupported(`terminal array at ${pointer || '/'}`);
      strategy = 'branch';
    }
    // The published schema with `type` and `nullable` encoded from the selected kinds (MODEL 114): in the slice a
    // single declared type with optional `nullable: true` is already that encoding, so the merged schema stands.
    if (Array.isArray(schema.type) && (rest & (rest - 1)) === 0) unsupported(`array-valued type at ${pointer || '/'}`);
    const id = add(isObject ? OBJECT : isArray ? ARRAY : LEAF, pointer, key, up, d);
    if (d > g.maxDepth) g.maxDepth = d;
    g.byPointer.set(pointer, [id]);
    // Probe 6b (refs): the occurrences of each template, by its origin path (BlueprintNode.path, types/node.ts:152-153).
    const sharing = occByTemplate.get(template.path);
    if (sharing) sharing.push(id);
    else occByTemplate.set(template.path, [id]);
    g.ntype[id] = (rest & (rest - 1)) !== 0 ? NT_UNION : NODE_TYPE[rest];
    if (!isObject && !isArray) g.accept[id] = mask;
    if (up >= 0) {
      g.children[up].push(id);
      g.childByKey[up].set(key, [id]);
    }
    // MODEL 112: single-valued controls and `default`: the last selected declaration containing the key.
    let def: Bundle['settings']['default'];
    for (const f of facets) if (f.schema && typeof f.schema === 'object' && 'default' in f.schema) def = { declaration: f.id, value: f.schema.default };
    if (def && def.value !== undefined) {
      if (isObject || isArray) unsupported(`container default at ${pointer || '/'}`);
      g.defaults[id] = def.value;
    }
    // MODEL 112, 114, 116: flags start visible true, readOnly and disabled false; booleans AND (visible) or OR.
    const flags = { visible: true, readOnly: false, disabled: false };
    for (const f of facets) {
      if (f.schema?.readOnly === true) flags.readOnly = true;
      const c = f.schema?.controls;
      if (!c || f.scope !== 'node') continue;
      for (const k of FLAG_KEYS)
        if (typeof c[k] === 'boolean') flags[k] = k === 'visible' ? flags[k] && c[k] : flags[k] || c[k];
    }
    // Probe 6b (allOf), readChildControlDeclarations.ts:56-84: a fragment's controls other than active, fields and
    // discriminator are a contribution of every child its `properties` name; flags combine as above (MODEL 112, 116).
    for (const f of parentOwn) {
      const c = f.schema?.controls;
      if (f.scope !== 'fragment' || !c || typeof c !== 'object' || !isNamed(f.schema, key)) continue;
      for (const k of Object.keys(c)) {
        if (k === 'active' || k === 'fields' || k === 'discriminator') continue;
        if (!(FLAG_KEYS as readonly string[]).includes(k)) unsupported(`fragment control ${k} at ${pointer}`);
        const v = c[k];
        if (typeof v === 'boolean') flags[k as 'visible'] = k === 'visible' ? flags.visible && v : (flags as any)[k] || v;
      }
    }
    // `required` (MODEL 114 conjunction; isRequired by the parent's object branch, projectField.ts:433): static.
    const parentSchema = parentBundle?.effectiveSchema.schema;
    const isRequired = !!parentBundle && parentBundle.strategy === 'branch' && Array.isArray(parentSchema?.required) && parentSchema.required.includes(key);
    const bundle: Bundle = {
      template,
      selectedTemplate: template.declarationRows?.get(firstTyped.id) ?? template,
      strategy,
      entry,
      effectiveSchema: merged,
      types,
      hasTypeConflict: merged.hasTypeConflict,
      selectedDeclarationIds: facets.map((f) => f.id),
      isRequired,
      settings: def ? { default: def, projection: undefined } : NO_SETTINGS,
      flags: flagParts[+flags.visible | (+flags.readOnly << 1) | (+flags.disabled << 2)] ??= Object.freeze(flags),
      flagCells: NO_CELLS,
    };
    bundles[id] = bundle;
    // Probe 6d (MODEL "Interaction"; collectAttachments.ts:52-72): each own declaration's `resetInteraction` attaches a
    // predicate to the field, a boolean as authored or the Blueprint's compiled expression at its schema path (bound in
    // the expressions loop below). A gated declaration with controls is refused above (gateFacets), so every attached
    // declaration is selected while the field is live.
    // Probe 6d (MODEL injectTo; collectAttachments.ts:32-50): an own declaration's `injectTo` attaches its handler, a
    // function as authored or a string the Blueprint compiled (readInjectHandler.ts). A fragment's handler applies to the
    // children it declares (not built: named), and the core holds one handler per occurrence (a second is named).
    for (const decl of own) {
      const authored = decl.schema?.controls?.injectTo;
      if (authored === undefined) continue;
      if (decl.scope === 'fragment') unsupported(`fragment control injectTo at ${pointer || '/'}`);
      if (bundle.inject) unsupported(`several injectTo at ${pointer || '/'}`);
      bundle.inject = { authored, schemaPath: `${decl.schemaPath}/controls/injectTo`, reporting: { id: decl.id, order: decl.order }, expression: undefined, id };
      injectBundles.push(bundle);
    }
    for (const decl of own) {
      const value = decl.schema?.controls?.resetInteraction;
      if (value === undefined) continue;
      // MODEL 78: a fragment's controls other than its own `active` apply to the children it declares, not to its host;
      // that binding is not built here (named as the other fragment controls are).
      if (decl.scope === 'fragment') unsupported(`fragment control resetInteraction at ${pointer || '/'}`);
      const schemaPath = `${decl.schemaPath}/controls/resetInteraction`;
      resetSeen.value = true;
      (bundle.resets ??= []).push({ schemaPath, value: typeof value === 'boolean' ? value : undefined, reporting: { id: decl.id, order: decl.order } });
    }
    if (isArray) {
      bundle.arrayNode = template;
      arrays.push([id, template, pointer]);
      hasArray = true;
    }
    if (isMixed) selectors[id] = { decls: own, gates: [], cache: new Map(), template, key };
    // MODEL 99: any eligible structural declaration admits the field; an ungated one admits it always.
    const structural = own.filter((d: any) => d.role === 'declaration');
    if (structural.length && structural.every((d: any) => d.gates.length)) {
      // The root is always admitted (MODEL 99: a field is live when admitted and its parent is live; the root has none).
      if (up < 0) unsupported(`active on the root`);
      admissions.push([id, pointer, structural.map((d: any) => d.gates)]);
    }
    onPath.add(template);
    if (isObject) for (const child of template.childEntries) {
      if (g.childByKey[id].has(child.name)) unsupported(`several bindings of ${pointer}/${child.name}`);
      visit(child.node, child, `${pointer}/${child.name}`, child.name, id, d + 1, bundle, own);
    }
    onPath.delete(template);
  };
  visit(rootTemplate, rootEntry, prefix, '', -1, 0, undefined);
  const fieldCount = g.count;
  // One context occurrence standing for the whole form context (`@` dependencies read the context object); an item
  // template reads it through the enclosing graphs.
  if (level === 0) {
    contextSlot = add(CONTEXT, '', '@', -1, 0);
    g.contextSlots.push(['@', contextSlot]);
  }
  // Expressions: compiled callables of the Blueprint with their dependencies, bound at the host occurrence.
  // Probe 6b (refs): an expression is compiled once per template (hostPath = the template's origin path); it binds at
  // every occurrence of that template, its relative dependencies rebound at that occurrence (types/node.ts:213-214).
  for (const e of bp.expressions) {
    const ids = occByTemplate.get(e.hostPath) ?? g.byPointer.get(e.hostPath);
    // Probe 6c: an expression whose host is in another graph binds there (compileBlueprint checks every one bound).
    if (!ids) continue;
    if (e.key !== 'active') bound.add(e);
    for (const host of ids) {
    const hostPath = g.pointer[host];
    const reads: number[] = track(e.dependencies.map((dep: string) => {
      if (dep === '@') return locate('@', dep);
      if (dep.startsWith('@')) unsupported(`context pointer ${dep}`);
      return locate(resolvePath(hostPath, dep), `${dep} of ${e.schemaPath}`);
    }));
    const evaluate = e.evaluate;
    const args = new Array(reads.length);
    // Probe 6d: the failure occurrence of this expression at this host (evaluateDerived.ts:125-138 for `derived`,
    // evaluateFlag.ts:64-72 for a flag; a flag's reporting declaration is the one that selects it, here its own).
    const meta: FailureMeta = {
      key: `${e.key}\u0000${e.schemaPath}\u0000${hostPath}`, code: 'expression',
      message: e.key === 'derived' ? `Derive expression failed at ${e.schemaPath}` : `State key expression failed at ${e.schemaPath}`,
      pointer: hostPath, declaration: e.schemaPath, reporting: reportingOf(declById.get(e.declarationId)),
    };
    // The core passes its read view by local id; the Blueprint callable takes its dependencies in authored order.
    const formula = (view: unknown[]) => {
      counters.cells++;
      for (let i = 0; i < reads.length; i++) args[i] = view[reads[i]];
      return watched(meta, () => evaluate(args));
    };
    if (e.key === 'derived') {
      if (g.kind[host] !== LEAF) unsupported(`derived on a container ${e.hostPath}`);
      if (bundles[host].settings.default !== undefined && bundles[host].settings.default!.value !== undefined) unsupported(`derived with default at ${e.hostPath}`);
      g.formula[host] = formula;
      g.reads[host] = track([...new Set(reads)]);
      if (bundles[host].settings === NO_SETTINGS) bundles[host].settings = { projection: undefined };
      bundles[host].settings.derived = e.declarationId;
      bundles[host].derivedDeclaration = e.declarationId;
      derivedSchemaPath[host] = e.schemaPath;
    } else if (e.key === 'visible' || e.key === 'readOnly' || e.key === 'disabled') {
      // Probe 6b (allOf): a fragment's flag expression evaluates at its host for each child the fragment names.
      const decl = declById.get(e.declarationId);
      const owners: number[] = decl?.scope === 'fragment'
        ? g.children[host].filter((c: number) => isNamed(decl.schema, g.key[c]))
        : [host];
      for (const owner of owners) {
        if (bundles[owner].flagCells[e.key as 'visible'] >= 0) unsupported(`several ${e.key} expressions at ${g.pointer[owner]}`);
        const flag = add(FLAG, g.pointer[owner], '', -1, 0);
        g.owner[flag] = owner;
        g.formula[flag] = formula;
        g.reads[flag] = track([...new Set(reads)]);
        if (e.key === 'visible') g.flagOf[owner] = flag;
        if (bundles[owner].flagCells === NO_CELLS) bundles[owner].flagCells = { ...NO_CELLS };
        bundles[owner].flagCells[e.key] = flag;
      }
    } else if (e.key === 'injectTo') {
      const inject = bundles[host].inject;
      if (!inject || inject.schemaPath !== e.schemaPath) unsupported(`expression key ${e.key}`);
      inject.expression = e;
    } else if (e.key === 'resetInteraction') {
      // Probe 6d: the predicate of the attachment at this schema path (evaluateCommitPredicate.ts:21-36 reads its
      // dependencies from the committed output, relative to the field).
      const reset = bundles[host].resets?.find((r: any) => r.schemaPath === e.schemaPath);
      if (!reset) unsupported(`expression key ${e.key}`);
      reset.expression = e;
    } else if (e.key !== 'active') unsupported(`expression key ${e.key}`);
    }
  }
  // Probe 6d: bind each attached handler at its occurrence; the call goes through the entries' binding (`injects.call`,
  // which builds the handler context of MODEL injectTo from the firing view) and a throw is recorded as the
  // occurrence's failure (invokeInject.ts:64-78: ExpressionThrew, "Derive expression failed at <control path>").
  for (const b of injectBundles) {
    const { authored, expression, schemaPath, reporting, id: at } = b.inject;
    const handler = readInjectHandler(authored, expression);
    if (!handler) continue;
    g.inject[at] = (value: unknown, ctx: any) => watched(
      { key: `inject\u0000${schemaPath}\u0000${ctx.dataPath}`, code: 'expression', message: `Derive expression failed at ${schemaPath}`, pointer: ctx.dataPath, declaration: schemaPath, reporting },
      () => injects.call!(handler, value, ctx, schemaPath),
    );
  }
  // Probe 6b, gate.active: one gate occurrence per authored condition and host (BlueprintGate.schemaPath; the host is
  // reached from the target by `hostEdges`, types/node.ts:20-30), evaluating the Blueprint's compiled `active`
  // expression at that host; a declaration with several gates admits through their conjunction (types/node.ts:98-99).
  const gateAt = new Map<string, number>();
  // Probe 6d: a gate's reporting declaration is the first declaration in declaration order that carries it
  // (applyEquation.ts:41-44 reports a gate with its equation's declaration); evaluateCondition.ts:111-129 for the rest.
  const gateDecl = new Map<any, any>();
  for (const decl of [...declById.values()].sort((a, b) => a.id - b.id)) for (const gt of decl.gates ?? []) if (!gateDecl.has(gt)) gateDecl.set(gt, decl);
  const gateMeta = (gate: any, host: string, code: 'guard' | 'expression'): FailureMeta => ({
    key: `gate\u0000${gate.kind}\u0000${gate.schemaPath}\u0000${host}`, code, message: `Gate evaluation failed at ${gate.schemaPath}`,
    pointer: host, declaration: gate.schemaPath, reporting: reportingOf(gateDecl.get(gate)),
  });
  const newGate = (pointer: string, owner: number, formula: (view: unknown[]) => unknown, reads: number[]) => {
    const occ = add(GATE, pointer, '', -1, 0);
    g.owner[occ] = owner;
    g.gated[occ] = [];
    g.formula[occ] = formula;
    g.reads[occ] = reads;
    g.hasGate = true;
    return occ;
  };
  const gateOf = (gate: any, target: string): number => {
    let host = target;
    for (let i = 0; i < gate.hostEdges.length; i++) host = host.slice(0, host.lastIndexOf('/'));
    const key = `${gate.kind}\u0000${gate.schemaPath}\u0000${gate.isNegated ? 1 : 0}\u0000${host}`;
    const known = gateAt.get(key);
    if (known !== undefined) return known;
    const owner = g.byPointer.get(host)?.[0] ?? unsupported(`gate host ${host || '/'}`);
    let occ: number;
    if (gate.kind === 'discriminator') {
      // evaluateCondition.ts:100-104: the tag at the host's property is one of the branch's authored values
      // (SameValueZero, no coercion); a branch whose tag kind the host cannot hold never holds.
      const { propertyName, values, isKindUnreachable } = gate.condition;
      const at = g.byPointer.get(`${host}/${propertyName}`)?.[0] ?? unsupported(`discriminator property ${host}/${propertyName}`);
      occ = newGate(host, owner, (view: unknown[]) => !isKindUnreachable && values.includes(view[at]), [at]);
    } else if (gate.kind === 'if') {
      // MODEL 99 (`if` uses the supplied predicate on the host's view) and evaluateCondition.ts:71-95: the view holds the
      // present values of the names the condition reads; the predicate is the runtime's guard (createRecordSettlement.ts
      // 26-35), bound by the entries before each operation; `then` holds on true, `else` (isNegated) on false.
      const condition = gate.condition;
      const names = conditionNames(condition);
      const reads = names.map((n) => g.byPointer.get(`${host}/${n}`)?.[0] ?? unsupported(`if name ${host}/${n}`));
      const want = !gate.isNegated;
      const meta = gateMeta(gate, host, 'guard');
      occ = newGate(host, owner, (view: unknown[]) => {
        const x: Record<string, unknown> = {};
        for (let i = 0; i < names.length; i++) if (view[reads[i]] !== undefined) x[names[i]] = view[reads[i]];
        const result = watched(meta, () => guard.predicate?.(condition, x, gate));
        return want ? result === true : result === false;
      }, [...new Set(reads)] as number[]);
    } else if (typeof gate.condition === 'boolean') {
      const value = gate.condition;
      occ = newGate(host, owner, () => value, NO_IDS);
    } else {
      const origin = bundles[owner]?.template.path ?? host;
      const e = bp.expressions.find((x: any) => x.key === 'active' && x.schemaPath === gate.schemaPath && x.hostPath === origin)
        ?? unsupported(`gate expression ${gate.schemaPath} at ${host || '/'}`);
      const reads: number[] = track(e.dependencies.map((dep: string) => {
        if (dep === '@') return locate('@', dep);
        if (dep.startsWith('@')) unsupported(`context pointer ${dep}`);
        return locate(resolvePath(host, dep), `${dep} of ${e.schemaPath}`);
      }));
      const args = new Array(reads.length);
      const evaluate = e.evaluate;
      const meta = gateMeta(gate, host, 'expression');
      occ = newGate(host, owner, (view: unknown[]) => {
        counters.cells++;
        for (let i = 0; i < reads.length; i++) args[i] = view[reads[i]];
        return watched(meta, () => evaluate(args));
      }, track([...new Set(reads)]));
    }
    gateAt.set(key, occ);
    return occ;
  };
  const conjunction = (list: any[], pointer: string, id: number): number => {
    const parts = list.map((gate: any) => gateOf(gate, pointer));
    if (parts.length === 1) return parts[0];
    const key = `and\u0000${parts.join(',')}`;
    const occ = gateAt.get(key) ?? newGate(pointer, id, (view: unknown[]) => parts.every((x: number) => view[x] === true), [...new Set(parts)] as number[]);
    gateAt.set(key, occ);
    return occ;
  };
  for (const [id, sel] of selectors.entries()) if (sel) sel.gates = sel.decls.map((d: any) => d.gates.length ? conjunction(d.gates, g.pointer[id], id) : -1);
  for (const [id, pointer, lists] of admissions) {
    const branch: number[] = [];
    for (const list of lists) {
      const occ = conjunction(list, pointer, id);
      if (!branch.includes(occ)) branch.push(occ);
    }
    g.branchGates[id] = branch;
    for (const occ of branch) g.gated[occ] = [...g.gated[occ], id];
  }
  // Probe 6c: seal the graph: externals read before sealing take their final local index count + e.
  sealed = true;
  for (const list of readLists) for (let i = 0; i < list.length; i++) if (list[i] < 0) list[i] = g.count - list[i] - 1;
  const cb: GraphBundles = { bundles, selectors, derivedSchemaPath, fieldCount, graph: g, options };
  g.cb = cb;
  // Probe 6c: each array occurrence's item template (its first item binding supplies the declarations of the root;
  // getItemEntries.ts:16-45 binds the same candidate at every list position).
  for (const [id, arrayNode, pointer] of arrays) {
    // An array template reached again inside its own item template is a recursive reference (c2 "recursion through
    // properties"; core R7 compiles a back edge only when it reads nothing outside itself).
    if (building.has(arrayNode) || arrayNode.item.materializeChildren) unsupported(`recursive reference at ${pointer || '/'}`);
    building.add(arrayNode);
    const entry = getItemEntries(arrayNode, 0)[0] ?? unsupported(`array without an item binding at ${pointer || '/'}`);
    const item = buildGraph(bp, options, arrayNode.item, entry, `${pointer}/*`, level + 1, locate, bound);
    building.delete(arrayNode);
    g.template[id] = item.g;
    if (item.hasArray) hasArray = true;
  }
  return { g, cb, contextSlot, hasArray };
}
