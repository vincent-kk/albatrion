// Probe engine: change propagation over a static graph compiled once per authored schema.
// Supports `type: 'object'` with `properties` and gated `oneOf`/`anyOf` branches (each branch an object with
// `properties` and an optional `controls.active`, resolved from the host), `type: 'number'` with an optional
// `default`, `type: 'array'` whose `items` is `{ type: 'number' }`, `controls.derived` (held derivation),
// `controls.visible` (a flag) and `controls.active` (a presence gate). Every other keyword or control throws
// "unsupported". Presence and selection are derived flags with recorded reads; liveness follows MODEL Selection.
import { isDeepStrictEqual } from 'node:util';
import { compileExpression, resolvePointer } from './expr';

export const OBJECT = 0;
/** A value field: a scalar, a union of kinds, or a terminal object or array (T6); its reading follows T3. */
export const LEAF = 1;
export const ARRAY = 2;
/** A `controls.visible` flag of its owner field: a derived boolean outside the value tree. */
export const FLAG = 3;
/** One context key read by some expression. */
export const CONTEXT = 4;
/** A presence gate: a field's own `controls.active` or a branch's `controls.active`. */
export const GATE = 5;
/** A virtual group (V1): a source-less node beside its object's children, outside the published tree. */
export const VIRTUAL = 6;
/** Reserved context name read by an expression path that names a virtual group: always ⊥ (V1). */
const ABSENT = '\u0000virtual';

/** Static graph of one authored schema: one occurrence per field, flag, gate and read context key (root = 0). */
export interface Graph {
  count: number;
  pointer: string[];
  parent: number[];
  key: string[];
  kind: number[];
  depth: number[];
  maxDepth: number;
  children: number[][];
  /** Source slot of each occurrence: one per address (parent, key), shared by the occurrences declared there. */
  slot: number[];
  /** Occurrences of each child name; several only for names declared by branches with different node types. */
  childByKey: (Map<string, number[]> | null)[];
  byPointer: Map<string, number[]>;
  defaults: unknown[];
  /** V5: a member's group default: [group active gate or -1, element] (null when no group declares one). */
  groupDefault: ([number, unknown] | null)[];
  formula: (((values: unknown[]) => unknown) | null)[];
  reads: number[][];
  readers: number[][];
  rank: number[];
  /** Visible flag of a field (-1 when none) and owner field of a visible flag (-1 otherwise). */
  flagOf: number[];
  owner: number[];
  /** Own `controls.active` gate of a field (-1 when none). */
  ownGate: number[];
  /** Branch gates of a field, any of which admits it; null when an ungated declaration admits it. */
  branchGates: (number[] | null)[];
  /** Fields whose liveness a gate decides directly. */
  gated: number[][];
  contextSlots: [string, number][];
  /** Nesting level: 0 for the form, enclosing level + 1 for an item template. */
  level: number;
  /** Item template of each array occurrence (null otherwise). */
  template: (Graph | null)[];
  /** Enclosing-graph ids this template reads; local index count + e stands for externals[e]. */
  externals: number[];
  /** Resolves a pointer or context name outside this template into the enclosing graph (null for the form). */
  outer: ((abs: string, context: string | null) => number) | null;
  /** Operation scratch: the read values of the formula being evaluated, by local index. */
  view: unknown[];
  /** Loop of each formula occurrence (-1 when none) and the loops' members in declaration occurrence order (L1). */
  loopOf: number[];
  loops: number[][];
  /** Whether this graph or an item template under it has a loop: only then can an operation exhaust (E1). */
  hasLoop: boolean;
  /** Whether this graph or an item template under it has a gate: only then can a field leave or return (D0-D2). */
  hasGate: boolean;
  /** B1: this graph or a template under it has an `injectTo` rule: the journal then rolls back a refused layer. */
  hasInject: boolean;
  /** W0: this graph or a template under it declares a default; with `hasGate`, defaults follow the waiting relation. */
  hasDefault: boolean;
  /** Occurrences declared earlier / later at the same address with another node type (G4); null when none. */
  twinsBefore: (number[] | null)[];
  twinsAfter: (number[] | null)[];
  /** V1: member names of a virtual group occurrence; groups declared by an object occurrence. */
  members: (string[] | null)[];
  groups: number[][];
  /** Own departure setting (D2): `unsetOnInactive` (undefined when not declared) and `inactiveValue` (by `hasInactiveValue`). */
  unset: (boolean | undefined)[];
  inactiveValue: unknown[];
  hasInactiveValue: boolean[];
  /** Accepted kinds (T1) of a value field, 0 for a branch container; node type (T7) of every field. */
  accept: number[];
  ntype: number[];
  /** `controls.injectTo` handler of a value field of the form (null otherwise). */
  inject: (((value: unknown, context: unknown) => unknown) | null)[];
  /** C1: a container whose output is produced during Solve (read by an expression, or under such a container). */
  produced: boolean[];
  /** V8: the virtual groups each member occurrence belongs to (empty for a non-member). */
  memberGroups: number[][];
  /** T1: prefix templates of a tuple array occurrence (null for a list or a non-array). */
  prefix: (Graph[] | null)[];
  /** X1: the cross-region loop an occurrence of this graph belongs to (null when none). */
  xmember: (XLoop | null)[];
}

/** X1: a loop across an array boundary: G in the enclosing graph g, Y in the item template T of array A. */
interface XLoop {
  g: Graph;
  array: number;
  G: number[];
  T: Graph;
  Y: number[];
}

/** Rank span of one nesting level (MODEL line 212: an item reads only its own instance and enclosing scopes). */
export const LEVEL_SPAN = 1 << 20;

const graphs = new WeakMap<object, Graph>();
const FIELD_KEYS = new Set(['prefixItems', 'additionalItems', 'type', 'properties', 'items', 'controls', 'default', 'oneOf', 'anyOf', 'allOf', 'nullable', 'options', 'if', 'then', 'else']);

/** L8: the host-supplied condition predicate (condition schema, value) => boolean | undefined; undefined selects neither. */
let conditionPredicate: (condition: Record<string, unknown>, value: Record<string, unknown>) => boolean | undefined = () => undefined;
export function setConditionPredicate(predicate: typeof conditionPredicate): void {
  conditionPredicate = predicate;
}
const BRANCH_KEYS = new Set(['properties', 'controls']);

function unsupported(message: string): never {
  throw new Error(`unsupported: ${message}`);
}

/** Accepted-kind bits of a value field (T1). */
export const K_STRING = 1;
export const K_NUMBER = 2;
export const K_BOOLEAN = 4;
export const K_NULL = 8;
export const K_OBJECT = 16;
export const K_ARRAY = 32;
/** Node types (T1, T7): the holder of an address slot records one of these. */
export const NT_OBJECT = 0;
export const NT_ARRAY = 2;
export const NT_STRING = 3;
export const NT_NUMBER = 4;
export const NT_BOOLEAN = 5;
export const NT_NULL = 6;
export const NT_UNION = 7;
const KIND_BITS: Record<string, number> = { string: K_STRING, number: K_NUMBER, integer: K_NUMBER, boolean: K_BOOLEAN, null: K_NULL, object: K_OBJECT, array: K_ARRAY };
const NODE_TYPE: Record<number, number> = { [K_STRING]: NT_STRING, [K_NUMBER]: NT_NUMBER, [K_BOOLEAN]: NT_BOOLEAN, [K_NULL]: NT_NULL, [K_OBJECT]: NT_OBJECT, [K_ARRAY]: NT_ARRAY };
const PLAIN_INTEGER = /^\s*-?\d+\s*$/;

/** Membership of a source in the accepted kinds (T2, MODEL lines 130-136). */
function member(mask: number, v: unknown): boolean {
  switch (typeof v) {
    case 'string': return (mask & K_STRING) !== 0;
    case 'boolean': return (mask & K_BOOLEAN) !== 0;
    case 'number': return (mask & K_NUMBER) !== 0 && Number.isFinite(v);
    case 'object': return v === null ? (mask & K_NULL) !== 0 : Array.isArray(v) ? (mask & K_ARRAY) !== 0 : (mask & K_OBJECT) !== 0;
    default: return false;
  }
}

/** The accepted reading of a source under the accepted kinds (T3, MODEL line 138); ⊥ (undefined) when none. */
function readAs(mask: number, v: unknown): unknown {
  if (v === undefined) return undefined;
  if (member(mask, v)) return v;
  const t = typeof v;
  if ((mask & K_STRING) !== 0 && ((t === 'number' && Number.isFinite(v)) || t === 'boolean')) return String(v);
  if ((mask & K_NUMBER) !== 0) {
    if (t === 'boolean') return v ? 1 : 0;
    if (t === 'string') {
      let n: unknown;
      try {
        n = JSON.parse(v as string);
      } catch {
        n = undefined;
      }
      if (typeof n === 'number' && Number.isFinite(n) && (!PLAIN_INTEGER.test(v as string) || Number.isSafeInteger(n))) return n;
    }
  }
  if ((mask & K_BOOLEAN) !== 0) {
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v === 1) return true;
    if (v === 0) return false;
  }
  return undefined;
}

/** R2 (MODEL 278): a plain-object patch over an absent or non-object base: its keys without those supplied as `undefined`. */
function withoutUndefined(v: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v)) if (v[k] !== undefined) out[k] = isRecord(v[k]) ? withoutUndefined(v[k] as Record<string, unknown>) : v[k];
  return out;
}

/** R4: marker of an input refused by MODEL 65 (a recognized container that is its own ancestor). */
const CYCLIC: unique symbol = Symbol('cyclic input');

/**
 * R4 (MODEL 63, 65): copy on entry in one pass: recognized keys of arrays and plain objects, each own key read once (a
 * getter runs once), other values by reference; CYCLIC when a recognized container is its own ancestor.
 */
function copyOnEntry(v: unknown, path: object[]): unknown {
  if (v === null || typeof v !== 'object') return v;
  const isArray = Array.isArray(v);
  if (!isArray) {
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) return v;
  }
  if (path.includes(v)) return CYCLIC;
  path.push(v);
  let out: unknown;
  if (isArray) {
    const list = v as unknown[];
    const copy = new Array(list.length);
    // Probe 6c A9 (MODEL 63: copy the recognized keys of arrays): an array's recognized keys are its own indices; a
    // hole (an index the array does not own, also one an inherited getter would answer) is absent and is not read.
    for (let i = 0; i < list.length; i++) {
      const item = Object.prototype.hasOwnProperty.call(list, i) ? copyOnEntry(list[i], path) : undefined;
      if (item === CYCLIC) return CYCLIC;
      copy[i] = item;
    }
    out = copy;
  } else {
    const copy: Record<string, unknown> = {};
    for (const k of Object.keys(v as object)) {
      const read = (v as any)[k];
      if (read === undefined) continue;
      const item = copyOnEntry(read, path);
      if (item === CYCLIC) return CYCLIC;
      copy[k] = item;
    }
    out = copy;
  }
  path.pop();
  return out;
}

/** Copy on entry (MODEL line 63): recognized keys of arrays and plain objects, other values by reference. */
function copyValue(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(copyValue);
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v)) if ((v as any)[k] !== undefined) out[k] = copyValue((v as any)[k]);
  return out;
}

/** An empty output: '' or an empty container, omitted from its parent object by `omitEmpty` (T5, line 140). */
function isEmptyOutput(v: unknown): boolean {
  if (v === '') return true;
  if (v === null || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.length === 0;
  const proto = Object.getPrototypeOf(v);
  return (proto === Object.prototype || proto === null) && isEmptyObject(v);
}

/** Structural equality of leaves (MODEL How a write is judged): `===`, so the signs of zero are one value. */
function same(a: unknown, b: unknown): boolean {
  return a === b || (a !== a && b !== b);
}

/** Structural equality of values: containers by keys, leaves by `same`. */
function deepSame(a: unknown, b: unknown): boolean {
  if (same(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  if (ka.length !== Object.keys(b as object).length) return false;
  for (const k of ka) if (!(k in (b as object)) || !deepSame((a as any)[k], (b as any)[k])) return false;
  return true;
}

/** Compile an authored schema into its static graph; cached by schema identity. */
export function compile(schema: Record<string, unknown>): Graph {
  const cached = graphs.get(schema);
  if (cached) return cached;
  const g = compileGraph(schema, '', 0, null, schema, new Map());
  finalize(g, false, new Set());
  graphs.set(schema, g);
  return g;
}

/** Compile an authored schema (or an item template at `prefix`) into a fresh static graph, without the cache. */
/** R6: resolve `{ $ref: '#/...' }` (no sibling keyword) by JSON pointer in the authored root document. */
function resolveRef(node: Record<string, unknown>, root: Record<string, unknown>): Record<string, unknown> {
  for (let hops = 0; node !== null && typeof node === 'object' && '$ref' in node; hops++) {
    const ref = node.$ref;
    if (hops > 32 || typeof ref !== 'string' || !ref.startsWith('#') || Object.keys(node).length !== 1) unsupported(`$ref form ${String(ref)}`);
    let at: unknown = root;
    for (const raw of ref.slice(1).split('/').slice(1)) {
      const token = decodeURIComponent(raw).replace(/~1/g, '/').replace(/~0/g, '~');
      at = at !== null && typeof at === 'object' ? (at as Record<string, unknown>)[token] : undefined;
    }
    if (at === null || typeof at !== 'object' || Array.isArray(at)) unsupported(`$ref target ${ref}`);
    node = at as Record<string, unknown>;
  }
  return node;
}

function compileGraph(
  schema: Record<string, unknown>, prefix: string, level: number, outer: Graph['outer'],
  root: Record<string, unknown>, compiling: Map<object, Graph>,
): Graph {
  const g: Graph = {
    count: 0, pointer: [], parent: [], key: [], kind: [], depth: [], maxDepth: 0, slot: [], children: [], childByKey: [],
    byPointer: new Map(), defaults: [], groupDefault: [], formula: [], reads: [], readers: [], rank: [], flagOf: [], owner: [],
    ownGate: [], branchGates: [], gated: [], contextSlots: [], level, template: [], externals: [], outer, view: [],
    loopOf: [], loops: [], inject: [], produced: [], xmember: [], prefix: [], memberGroups: [], hasInject: false, hasLoop: false, accept: [], ntype: [], hasGate: false, hasDefault: false, unset: [], inactiveValue: [], hasInactiveValue: [], twinsBefore: [], twinsAfter: [], members: [], groups: [],
  };
  const arrays: [number, Record<string, unknown>, Record<string, unknown>[]][] = [];
  const expressions: (string | null)[] = [];
  const base: string[] = [];
  const declaration: unknown[] = [];
  /** V7: groups with a `derived`: [group occurrence, its active gate or -1, member names]. */
  const groupDerived: [number, number, string[]][] = [];
  /** L8: `if` gates: [gate, host pointer, condition, named keys, wanted result]. */
  const conditions: [number, string, Record<string, unknown>, string[], boolean][] = [];
  const add = (kind: number, pointer: string, key: string, up: number, d: number, expression: string | null, from: string) => {
    const id = g.count++;
    g.slot.push(id);
    g.pointer.push(pointer);
    g.key.push(key);
    g.kind.push(kind);
    g.parent.push(up);
    g.depth.push(d);
    g.children.push([]);
    g.childByKey.push(kind === OBJECT ? new Map() : null);
    g.defaults.push(undefined);
    g.groupDefault.push(null);
    g.flagOf.push(-1);
    g.owner.push(-1);
    g.ownGate.push(-1);
    g.branchGates.push(null);
    g.gated.push([]);
    g.template.push(null);
    g.prefix.push(null);
    g.memberGroups.push([]);
    g.inject.push(null);
    g.accept.push(0);
    g.ntype.push(-1);
    g.unset.push(undefined);
    g.twinsBefore.push(null);
    g.members.push(null);
    g.groups.push([]);
    g.twinsAfter.push(null);
    g.inactiveValue.push(undefined);
    g.hasInactiveValue.push(false);
    expressions.push(expression);
    base.push(from);
    declaration.push(undefined);
    return id;
  };
  const gate = (expression: unknown, owner: number, from: string) => {
    if (typeof expression !== 'string') unsupported(`active form at ${from}`);
    const flag = add(GATE, from, '', -1, 0, expression, from);
    g.owner[flag] = owner;
    return flag;
  };
  if (prefix !== '') compiling.set(schema, g);
  /** Schemas on the current property path: a reference reached again through properties is unsupported (R7). */
  const path = new Set<object>();
  const visit = (authored: Record<string, unknown>, pointer: string, key: string, up: number, d: number, branch: number) => {
    const node = resolveRef(authored, root);
    if (path.has(node)) unsupported(`recursion through properties at ${pointer}`);
    path.add(node);
    try {
      visitResolved(node, pointer, key, up, d, branch);
    } finally {
      path.delete(node);
    }
  };
  const visitResolved = (node: Record<string, unknown>, pointer: string, key: string, up: number, d: number, branch: number) => {
    for (const k of Object.keys(node))
      if (!FIELD_KEYS.has(k) && !(up < 0 && level === 0 && (k === '$defs' || k === 'definitions'))) unsupported(`keyword ${k} at ${pointer || '/'}`);
    const controls = (node.controls ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(controls))
      if (k !== 'derived' && k !== 'visible' && k !== 'active' && k !== 'injectTo' && k !== 'unsetOnInactive' && k !== 'inactiveValue' && k !== 'discriminator') unsupported(`control ${k} at ${pointer}`);
    if (controls.unsetOnInactive !== undefined && typeof controls.unsetOnInactive !== 'boolean') unsupported(`unsetOnInactive form at ${pointer}`);
    if (typeof controls.inactiveValue === 'function') unsupported(`inactiveValue resolver at ${pointer}`);
    // T1: normalize the declared types; T6: a container with no declared children, or `options.terminal`, is a value.
    const listed = Array.isArray(node.type) ? node.type : [node.type];
    let mask = 0;
    for (const t of listed) {
      const bits = typeof t === 'string' ? KIND_BITS[t] : undefined;
      if (bits === undefined) unsupported(`type ${String(t)} at ${pointer || '/'}`);
      mask |= bits;
    }
    if (node.nullable !== undefined && typeof node.nullable !== 'boolean') unsupported(`nullable form at ${pointer}`);
    if (node.nullable === true) mask |= K_NULL;
    const options = (node.options ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(options))
      if (!(k === 'terminal' && typeof options.terminal === 'boolean') && !(k === 'virtual' && options.virtual !== null && typeof options.virtual === 'object'))
        unsupported(`option ${k} at ${pointer || '/'}`);
    const rest = mask & ~K_NULL || mask;
    const ntype = (rest & (rest - 1)) !== 0 ? NT_UNION : NODE_TYPE[rest];
    const routes = node.properties !== undefined || node.oneOf !== undefined || node.anyOf !== undefined || node.allOf !== undefined || node.items !== undefined;
    // A bare object or array (no declared children, not terminal) is a branch holding extras: Q1, not supported.
    // X3: a bare object is a branch object holding only extras; a bare array (ordered raw extras) is not built.
    const bareObject = !routes && options.terminal !== true && mask === K_OBJECT;
    // X5: a bare array is a branch array of ordered raw extras, with no field nodes.
    const bareArray = !routes && options.terminal !== true && mask === K_ARRAY;
    if (!routes && !bareObject && !bareArray && options.terminal !== true && (rest & (K_OBJECT | K_ARRAY)) !== 0) unsupported(`bare container at ${pointer || '/'}`);
    const kind = bareObject ? OBJECT : bareArray ? ARRAY : !routes || options.terminal === true ? LEAF : rest === K_OBJECT ? OBJECT : rest === K_ARRAY ? ARRAY : -1;
    if (kind < 0) unsupported(`children on a non-container type at ${pointer || '/'}`);
    if (kind !== LEAF && mask !== rest) unsupported(`nullable branch container at ${pointer || '/'}`);
    if (kind === LEAF && (node.oneOf !== undefined || node.anyOf !== undefined || node.allOf !== undefined)) unsupported(`branches on a terminal at ${pointer || '/'}`);
    const disc = controls.discriminator;
    if (disc !== undefined && (typeof disc !== 'string' || kind !== OBJECT || (node.properties as any)?.[disc] === undefined || disc.includes('/')))
      unsupported(`discriminator form at ${pointer || '/'}`);
    if (controls.injectTo !== undefined && (typeof controls.injectTo !== 'function' || kind !== LEAF))
      unsupported(`injectTo form at ${pointer}`);
    if (controls.derived !== undefined && typeof controls.derived !== 'string') unsupported(`derived form at ${pointer}`);
    if (controls.visible !== undefined && typeof controls.visible !== 'string') unsupported(`visible form at ${pointer}`);
    const derived = (controls.derived as string | undefined) ?? null;
    if (kind !== LEAF && (derived !== null || node.default !== undefined)) unsupported(`derived or default on a container at ${pointer || '/'}`);
    if (derived !== null && node.default !== undefined) unsupported(`derived with default at ${pointer}`);
    if (kind === OBJECT && node.items !== undefined) unsupported(`items at ${pointer || '/'}`);
    if (kind === ARRAY && (node.properties !== undefined || node.oneOf !== undefined || node.anyOf !== undefined || node.allOf !== undefined)) unsupported(`properties at ${pointer}`);
    if (up < 0 && controls.active !== undefined) unsupported('active on the root');
    // Probe 6c A5 (MODEL 245: a default fills when its field appears at an empty place; the model names no exception for
    // a template root): a scalar default at an item template root is taken; a derived there stays unsupported.
    if (up < 0 && derived !== null) unsupported(`derived on an item template root at ${pointer}`);
    // One address, one node type: declarations of one name with the same type are one field (MODEL Selection).
    const twins = up >= 0 ? g.childByKey[up]!.get(key) ?? [] : [];
    const twin = twins.find((t) => g.ntype[t] === ntype);
    if (twin !== undefined) {
      if (!isDeepStrictEqual(declaration[twin], node)) unsupported(`differing declarations of one type at ${pointer}`);
      const gates = g.branchGates[twin];
      if (gates !== null) {
        if (branch < 0) g.branchGates[twin] = null;
        else gates.push(branch);
      }
      if (branch >= 0) g.gated[branch].push(twin);
      return;
    }
    if (twins.length && (branch < 0 || twins.some((t) => g.branchGates[t] === null))) unsupported(`ungated shapes of different types at ${pointer}`);
    const id = add(kind, pointer, key, up, d, derived, pointer);
    if (twins.length) g.slot[id] = g.slot[twins[0]];
    declaration[id] = node;
    g.ntype[id] = ntype;
    g.unset[id] = controls.unsetOnInactive as boolean | undefined;
    if ('inactiveValue' in controls) {
      g.hasInactiveValue[id] = true;
      g.inactiveValue[id] = copyValue(controls.inactiveValue);
    }
    if (kind === LEAF) g.accept[id] = mask;
    if (d > g.maxDepth) g.maxDepth = d;
    g.byPointer.set(pointer, [...(g.byPointer.get(pointer) ?? []), id]);
    if (up >= 0) {
      g.children[up].push(id);
      g.childByKey[up]!.set(key, [...twins, id]);
    }
    if (branch >= 0) {
      g.branchGates[id] = [branch];
      g.gated[branch].push(id);
    }
    if (node.default !== undefined) g.defaults[id] = node.default;
    if (typeof controls.injectTo === 'function') g.inject[id] = controls.injectTo as Graph['inject'][number];
    if (typeof controls.visible === 'string') {
      const flag = add(FLAG, pointer, '', -1, 0, controls.visible, pointer);
      g.flagOf[id] = flag;
      g.owner[flag] = id;
    }
    if (controls.active !== undefined) {
      const flag = gate(controls.active, id, pointer);
      g.ownGate[id] = flag;
      g.gated[flag].push(id);
    }
    if (kind === OBJECT) {
      const props = (node.properties ?? {}) as Record<string, Record<string, unknown>>;
      for (const name of Object.keys(props)) visit(props[name], `${pointer}/${name}`, name, id, d + 1, -1);
      // V1: virtual groups follow the real properties; members are this object's declared children.
      const groups = (options.virtual ?? {}) as Record<string, Record<string, unknown>>;
      for (const name of Object.keys(groups)) {
        const group = groups[name];
        if (Object.keys(group).some((k) => k !== 'fields' && k !== 'controls') || !Array.isArray(group.fields) || g.childByKey[id]!.has(name))
          unsupported(`virtual group form at ${pointer}/${name}`);
        for (const f of group.fields as unknown[]) if (typeof f !== 'string' || !(f in props)) unsupported(`virtual member ${String(f)} at ${pointer}/${name}`);
        const gc = (group.controls ?? {}) as Record<string, unknown>;
        for (const k of Object.keys(gc)) if (k !== 'active' && k !== 'default' && k !== 'derived' && k !== 'injectTo') unsupported(`virtual group control ${k} at ${pointer}/${name}`);
        if (gc.derived !== undefined && typeof gc.derived !== 'string') unsupported(`virtual group derived form at ${pointer}/${name}`);
        if (gc.injectTo !== undefined && typeof gc.injectTo !== 'function') unsupported(`virtual group injectTo form at ${pointer}/${name}`);
        if (gc.default !== undefined && (!Array.isArray(gc.default) || gc.default.length !== (group.fields as unknown[]).length)) unsupported(`virtual group default shape at ${pointer}/${name}`);
        // V7: the group's `derived` compiles on the group occurrence and is moved into its members after compilation.
        const v = add(VIRTUAL, `${pointer}/${name}`, name, id, d + 1, (gc.derived as string | undefined) ?? null, `${pointer}/${name}`);
        // V4, V5: the group's active is a gate resolved from the group's address; its default binds per member.
        const groupGate = gc.active === undefined ? -1 : gate(gc.active, v, `${pointer}/${name}`);
        // V6: the group node's own liveness follows its active (owner's decision on Q4).
        if (groupGate >= 0) (g.ownGate[v] = groupGate), g.gated[groupGate].push(v);
        if (gc.injectTo !== undefined) g.inject[v] = gc.injectTo as (value: unknown, context: unknown) => unknown;
        if (gc.derived !== undefined) groupDerived.push([v, groupGate, (group.fields as string[]).slice()]);
        for (const f of group.fields as string[]) for (const member of g.childByKey[id]!.get(f)!) g.memberGroups[member].push(v);
        if (gc.default !== undefined) (group.fields as string[]).forEach((f, i) => {
          for (const member of g.childByKey[id]!.get(f)!) {
            if (g.groupDefault[member] !== null) unsupported(`two group defaults for ${pointer}/${f}`);
            g.groupDefault[member] = [groupGate, copyValue((gc.default as unknown[])[i])];
          }
        });
        g.members[v] = [...(group.fields as string[])];
        g.groups[id].push(v);
        g.childByKey[id]!.set(name, [v]);
        g.byPointer.set(`${pointer}/${name}`, [v]);
      }
      // Fragments in declaration order (MODEL line 70): allOf [1,i], then oneOf [3,i], anyOf [4,i] (G2).
      if ((node.then !== undefined || node.else !== undefined) && node.if === undefined) unsupported(`then or else without if at ${pointer || '/'}`);
      const cond = node.if as Record<string, unknown> | undefined;
      let names: string[] = [];
      if (cond !== undefined) {
        if (cond === null || typeof cond !== 'object' || Array.isArray(cond)) unsupported(`if form at ${pointer || '/'}`);
        for (const k of Object.keys(cond)) if (k !== 'properties' && k !== 'required') unsupported(`whole-host if at ${pointer || '/'}`);
        const required = (cond.required ?? []) as unknown[];
        if (!Array.isArray(required) || required.some((r) => typeof r !== 'string')) unsupported(`if required form at ${pointer || '/'}`);
        names = [...new Set([...Object.keys((cond.properties ?? {}) as object), ...(required as string[])])];
      }
      for (const keyword of ['allOf', 'then', 'else', 'oneOf', 'anyOf']) {
        const listed = node[keyword];
        if (listed === undefined) continue;
        const entries = keyword === 'then' || keyword === 'else' ? [listed] : listed;
        if (!Array.isArray(entries)) unsupported(`${keyword} form at ${pointer || '/'}`);
        for (const entry of entries as Record<string, unknown>[]) {
          if (keyword === 'then' || keyword === 'else') {
            if (entry === null || typeof entry !== 'object' || Object.keys(entry).some((k) => k !== 'properties')) unsupported(`${keyword} form at ${pointer || '/'}`);
            const flag = add(GATE, pointer, '', -1, 0, null, pointer);
            g.owner[flag] = id;
            conditions.push([flag, pointer, cond!, names, keyword === 'then']);
            const props = (entry.properties ?? {}) as Record<string, Record<string, unknown>>;
            for (const name of Object.keys(props)) visit(props[name], `${pointer}/${name}`, name, id, d + 1, flag);
            continue;
          }
          for (const k of Object.keys(entry)) if (!BRANCH_KEYS.has(k)) unsupported(`branch keyword ${k} at ${pointer || '/'}`);
          const bc = (entry.controls ?? {}) as Record<string, unknown>;
          for (const k of Object.keys(bc)) if (k !== 'active') unsupported(`branch control ${k} at ${pointer || '/'}`);
          // G1: a discriminator tag gates its union branch by `./k === tag` (any enum tag), AND-ed with the branch's
          // own active; the tag copy is not a declaration of the field (MODEL line 110). An untagged branch keeps
          // only its own gate; a branch without a gate is always on (a plain disjunction selects nothing by itself).
          let condition = bc.active as string | undefined;
          if (condition !== undefined && typeof condition !== 'string') unsupported(`active form at ${pointer || '/'}`);
          const props = (entry.properties ?? {}) as Record<string, Record<string, unknown>>;
          const tag = disc !== undefined && keyword !== 'allOf' ? props[disc as string] : undefined;
          if (tag !== undefined) {
            for (const k of Object.keys(tag)) if (k !== 'const' && k !== 'enum' && k !== 'type') unsupported(`tag keyword ${k} at ${pointer || '/'}`);
            const tags = 'const' in tag ? [tag.const] : Array.isArray(tag.enum) ? tag.enum : unsupported(`tag form at ${pointer || '/'}`);
            for (const t of tags) if (t !== null && typeof t !== 'string' && typeof t !== 'number' && typeof t !== 'boolean') unsupported(`tag value at ${pointer || '/'}`);
            for (const t of tags) if (typeof t === 'string' && /[\\'"]/.test(t)) unsupported(`tag text at ${pointer || '/'}`);
            const test = tags.length ? tags.map((t) => `./${disc} === ${typeof t === 'string' ? JSON.stringify(t) : String(t)}`).join(' || ') : 'false';
            condition = condition === undefined ? test : `(${test}) && (${condition})`;
          }
          const flag = condition === undefined ? -1 : gate(condition, id, pointer);
          for (const name of Object.keys(props)) if (props[name] !== tag) visit(props[name], `${pointer}/${name}`, name, id, d + 1, flag);
        }
      }
    } else if (kind === ARRAY && !bareArray) {
      // T1: the fixed prefix (`prefixItems`, or a legacy array-valued `items`) and the tail template.
      const legacy = Array.isArray(node.items);
      if (legacy && node.prefixItems !== undefined) unsupported(`prefixItems with array items at ${pointer}`);
      if (!legacy && node.additionalItems !== undefined) unsupported(`additionalItems without array items at ${pointer}`);
      const prefixList = (legacy ? node.items : node.prefixItems ?? []) as unknown[];
      if (!Array.isArray(prefixList)) unsupported(`prefixItems form at ${pointer}`);
      const tail = legacy ? node.additionalItems : node.items;
      if (tail === undefined || tail === true) unsupported(`a tuple without a tail template (raw extras) at ${pointer}`);
      const items = resolveRef(tail as Record<string, unknown>, root);
      if (items === null || typeof items !== 'object' || Array.isArray(items)) unsupported(`array items form at ${pointer}`);
      const pre = prefixList.map((x) => resolveRef(x as Record<string, unknown>, root));
      for (const x of pre) if (x === null || typeof x !== 'object' || Array.isArray(x)) unsupported(`prefix item form at ${pointer}`);
      arrays.push([id, items, pre]);
      if (d + 1 > g.maxDepth) g.maxDepth = d + 1;
    }
  };
  visit(schema, prefix, '', -1, 0, -1);
  for (const byKey of g.childByKey) if (byKey) for (const list of byKey.values()) if (list.length > 1)
    for (let i = 0; i < list.length; i++) {
      if (i > 0) g.twinsBefore[list[i]] = list.slice(0, i);
      if (i < list.length - 1) g.twinsAfter[list[i]] = list.slice(i + 1);
    }
  const contextIds = new Map<string, number>();
  const declared = g.count;
  for (let id = 0; id < declared; id++) {
    g.formula.push(null);
    g.reads.push([]);
  }
  /** An enclosing id read by this template, as its local index count + e (MODEL Templates, R1). */
  const external = (e: number) => {
    let at = g.externals.indexOf(e);
    if (at < 0) at = g.externals.push(e) - 1;
    return declared + at;
  };
  /** Resolve an absolute pointer or a context name in this graph, else through the enclosing graph. */
  const locate = (abs: string, context: string | null): number => {
    if (context !== null) {
      if (outer) return external(outer(abs, context));
      let slot = contextIds.get(context);
      if (slot === undefined) {
        slot = add(CONTEXT, '', context, -1, 0, null, '');
        contextIds.set(context, slot);
        g.contextSlots.push([context, slot]);
        g.formula.push(null);
        g.reads.push([]);
      }
      return slot;
    }
    if ((g.byPointer.get(abs) ?? []).some((t) => g.kind[t] === VIRTUAL)) return locate('', ABSENT);
    const targets = (g.byPointer.get(abs) ?? []).filter((t) => g.kind[t] === LEAF || g.kind[t] === OBJECT || g.kind[t] === ARRAY);
    if (targets.length === 1) return targets[0];
    if (targets.length === 0 && outer && !(abs + '/').startsWith(prefix + '/')) return external(outer(abs, null));
    return unsupported(`pointer ${abs}`);
  };
  for (let id = 0; id < declared; id++) {
    const source = expressions[id];
    if (source === null) continue;
    const from = base[id];
    const { evaluate, reads } = compileExpression(source, (ptr) => {
      if (ptr.startsWith('@')) {
        if (!ptr.startsWith('@.') || ptr.length < 3 || ptr.slice(2).includes('.') || ptr.includes('/')) unsupported(`context pointer ${ptr}`);
        return locate('', ptr.slice(2));
      }
      return locate(resolvePointer(from, ptr), null);
    });
    g.formula[id] = evaluate;
    g.reads[id] = reads;
  }
  // V7: each member's formula selects the group's element while the group's active holds, else its own formula.
  for (const [v, gateId, names] of groupDerived) {
    const groupFormula = g.formula[v]!;
    const groupReads = g.reads[v];
    g.formula[v] = null;
    g.reads[v] = [];
    names.forEach((name, i) => {
      for (const member of g.childByKey[g.parent[v]]!.get(name)!) {
        if (g.kind[member] !== LEAF) unsupported(`a group derived for a container member at ${g.pointer[member]}`);
        if (g.defaults[member] !== undefined) unsupported(`a group derived for a member with a default at ${g.pointer[member]}`);
        const own = g.formula[member];
        const reads = [...new Set([...g.reads[member], ...groupReads, ...(gateId >= 0 ? [gateId] : [])])];
        g.formula[member] = (view: unknown[]) => {
          if (gateId < 0 || view[gateId] === true) {
            const tuple = groupFormula(view);
            if (!Array.isArray(tuple) || tuple.length !== names.length) throw new Error('group derived shape');
            return tuple[i];
          }
          return own === null ? undefined : own(view);
        };
        g.reads[member] = reads;
      }
    });
  }
  // L8: an `if` gate reads the paths its condition names and passes their present values to the predicate.
  for (const [flag, host, cond, names, want] of conditions) {
    const reads = names.map((n) => locate(resolvePointer(host, `./${n}`), null));
    const unique = [...new Set(reads)];
    g.reads[flag] = unique;
    g.formula[flag] = (v: unknown[]) => {
      const x: Record<string, unknown> = {};
      for (let i = 0; i < names.length; i++) if (v[reads[i]] !== undefined) x[names[i]] = v[reads[i]];
      const result = conditionPredicate(cond, x);
      return want ? result === true : result === false;
    };
  }
  // Item templates compile once, after this graph's own reads (they may add context slots to the form).
  // R7: a template already being compiled is a back edge; it must not read outside itself.
  for (const [id, items, pre] of arrays) {
    const back = compiling.get(items);
    if (back !== undefined && back.externals.length) unsupported(`recursive template reading outside itself at ${g.pointer[id]}`);
    g.template[id] = back ?? compileGraph(items, `${g.pointer[id]}/*`, level + 1, locate, root, compiling);
    if (pre.length) g.prefix[id] = pre.map((x, i) => {
      if (compiling.has(x)) unsupported(`a recursive prefix template at ${g.pointer[id]}/${i}`);
      return compileGraph(x, `${g.pointer[id]}/${i}`, level + 1, locate, root, compiling);
    });
  }
  if (prefix !== '') compiling.delete(schema);
  return g;
}

/**
 * Readers, produced containers, ranks and loops of a compiled graph and the templates under it (C1, C2, L1).
 * `rootProduced`: the graph is an item template of a produced array, so its root container is produced.
 */
export function finalize(g: Graph, rootProduced: boolean, active: Set<Graph>): void {
  if (active.has(g)) {
    if (rootProduced) unsupported('a container read over a recursive template');
    return;
  }
  active.add(g);
  g.xmember = new Array(g.count).fill(null);
  const level = g.level;
  // C1: read containers (own expressions and templates' external reads), closed downwards.
  const read = new Array<boolean>(g.count).fill(false);
  for (let id = 0; id < g.count; id++) for (const r of g.reads[id]) if (r < g.count) read[r] = true;
  for (const T of g.template) if (T !== null) for (const e of T.externals) if (e < g.count) read[e] = true;
  for (const pre of g.prefix) for (const T of pre ?? []) for (const e of T.externals) if (e < g.count) read[e] = true;
  for (let id = 0; id < g.count; id++) {
    const k = g.kind[id];
    const up = g.parent[id];
    g.produced.push((k === OBJECT || k === ARRAY) && (read[id] || (up >= 0 ? g.produced[up] : id === 0 && rootProduced)));
  }
  for (let id = 0; id < g.count; id++) if (g.template[id] !== null) finalize(g.template[id]!, g.produced[id], active);
  for (let id = 0; id < g.count; id++) for (const P of g.prefix[id] ?? []) finalize(P, g.produced[id], active);
  for (let id = 0; id < g.count; id++) g.readers.push([]);
  for (let id = 0; id < g.count; id++) for (const r of g.reads[id]) if (r < g.count) g.readers[r].push(id);
  const deps = (id: number) => depsOf(g, id);
  const isNode = (r: number) => isRelationNode(g, r);
  /** C2: late = ranked after the enclosed regions (a produced array, or anything that depends on one). */
  const late = new Array<boolean>(g.count).fill(false);
  // Components of the relation (L1, Tarjan in the same visit order, so an acyclic graph keeps its ranks): a
  // component is ranked after every component it reads; a loop's members share its rank.
  g.rank = new Array(g.count).fill(-1);
  g.loopOf = new Array(g.count).fill(-1);
  const index = new Int32Array(g.count).fill(-1);
  const low = new Int32Array(g.count);
  const onStack = new Uint8Array(g.count);
  const stack: number[] = [];
  let counter = 0;
  let next = 0;
  const strong = (id: number) => {
    index[id] = low[id] = counter++;
    stack.push(id);
    onStack[id] = 1;
    let self = false;
    for (const r of deps(id)) {
      if (!isNode(r)) continue;
      if (r === id) self = true;
      if (index[r] < 0) {
        strong(r);
        low[id] = Math.min(low[id], low[r]);
      } else if (onStack[r]) low[id] = Math.min(low[id], index[r]);
    }
    if (low[id] !== index[id]) return;
    const members: number[] = [];
    let m: number;
    do {
      m = stack.pop()!;
      onStack[m] = 0;
      members.push(m);
    } while (m !== id);
    const rank = next++;
    let behind = false;
    for (const x of members) {
      if (g.produced[x] && g.kind[x] === ARRAY) behind = true;
      for (const r of deps(x)) if (isNode(r) && late[r]) behind = true;
    }
    for (const x of members) {
      g.rank[x] = behind ? (127 - level) * LEVEL_SPAN + rank : level * LEVEL_SPAN + rank;
      late[x] = behind;
    }
    if (members.length === 1 && !self) return;
    // MODEL 222: derived fields and gates are run as loop members; a flag or a container in a loop is not built.
    for (const x of members) if (g.kind[x] !== LEAF && g.kind[x] !== GATE) unsupported(`loop through a flag or container at ${g.pointer[x]}`);
    members.sort((a, b) => a - b);
    const loop = g.loops.push(members) - 1;
    for (const x of members) g.loopOf[x] = loop;
  };
  for (let id = 0; id < g.count; id++) if (isNode(id) && index[id] < 0) strong(id);
  // X1: an item template reading a late occurrence that depends on its own array closes a cross-region loop.
  refuseInjectingGates(g);
  const hasCross = crossLoops(g, late, deps, isNode);
  const prefixes = g.prefix.flatMap((p) => p ?? []);
  // T1: a prefix template reading a late occurrence orders across the boundary: "unsupported" as for a list (X1 covers lists).
  for (const P of prefixes) for (const e of P.externals) if (e < g.count && late[e]) unsupported(`a prefix template read of a late occurrence at ${g.pointer[e]}`);
  g.hasLoop = hasCross || g.loops.length > 0 || g.template.some((t) => t !== null && t.hasLoop) || prefixes.some((t) => t.hasLoop);
  g.hasInject = g.inject.some((h) => h !== null) || g.template.some((t) => t !== null && t.hasInject) || prefixes.some((t) => t.hasInject);
  g.hasGate = g.kind.includes(GATE) || g.template.some((t) => t !== null && t.hasGate) || prefixes.some((t) => t.hasGate);
  g.hasDefault = g.defaults.some((d) => d !== undefined) || g.groupDefault.some((d) => d !== null) || g.template.some((t) => t !== null && t.hasDefault) || prefixes.some((t) => t.hasDefault);
  active.delete(g);
}

/** Gates deciding an occurrence's liveness: its own, its branch gates, and those of its ancestors. */
function chainOf(g: Graph, id: number): number[] {
  const out: number[] = [];
  for (let at = id; at >= 0; at = g.parent[at]) {
    if (g.ownGate[at] >= 0) out.push(g.ownGate[at]);
    for (const b of g.branchGates[at] ?? []) out.push(b);
  }
  return out;
}

/**
 * Rank: a formula follows what it reads and every gate deciding the liveness of what it reads (and, for a
 * derived field, of itself, since appearance makes it stale). External reads are left out (R3).
 */
function depsOf(g: Graph, id: number): number[] {
  const local = g.reads[id].filter((r) => r < g.count);
  const out = [...local];
  for (const r of local) out.push(...chainOf(g, r));
  if (g.kind[id] === LEAF) out.push(...chainOf(g, id));
  // C2: a produced container follows its children's outputs and the gates on their liveness and its own.
  if (g.produced[id]) {
    out.push(...chainOf(g, id));
    for (const c of g.children[id]) if (g.kind[c] !== VIRTUAL) out.push(c, ...chainOf(g, c));
  }
  return out;
}

function isRelationNode(g: Graph, r: number): boolean {
  return g.formula[r] !== null || g.produced[r];
}

/** Q1: the error a refused form is created with: the kind of cycle and its members (a gate by host and kind). */
function refuseGateLoop(g: Graph, members: number[], what: string, T?: Graph, Y?: number[]): never {
  const name = (h: Graph, x: number) => (h.kind[x] === GATE ? `${h.pointer[h.owner[x]] || '/'} (gate)` : h.pointer[x] || '/');
  const names = [...members.map((x) => name(g, x)), ...(T && Y ? Y.map((y) => name(T, y)) : [])];
  throw new Error(`refused: gate loop, ${what}: ${JSON.stringify(names)}`);
}

/** Q1 N1 (switchable for the table): an injecting field in a gate's switched subtree counts at every read. */
export const detector = { injection: false };

/** Whether an occurrence's subtree (item templates included) holds a field with an `injectTo` handler. */
function injectsBelow(g: Graph, id: number, seen: Set<Graph>): boolean {
  if (g.inject[id] !== null) return true;
  const T = g.template[id];
  if (T !== null && !seen.has(T)) {
    seen.add(T);
    if (injectsBelow(T, 0, seen)) return true;
  }
  for (const c of g.children[id]) if (injectsBelow(g, c, seen)) return true;
  return false;
}

/** Q1 N1: refuse a gate that reads anything and switches a subtree holding an injecting field. */
function refuseInjectingGates(g: Graph): void {
  if (!detector.injection) return;
  for (let x = 0; x < g.count; x++) {
    if (g.kind[x] !== GATE || g.reads[x].length === 0) continue;
    for (const f of g.gated[x]) if (injectsBelow(g, f, new Set())) refuseGateLoop(g, [x, f], 'a gate switching an injecting field (N1)');
  }
}

/** Occurrences reachable from `from` (included) by `next`, as a membership array. */
function reachable(from: number[], next: (x: number) => number[], n: number): Uint8Array {
  const seen = new Uint8Array(n);
  const stack = [...from];
  for (const f of from) seen[f] = 1;
  while (stack.length) for (const y of next(stack.pop()!)) if (!seen[y]) stack.push(y), (seen[y] = 1);
  return seen;
}

/** X1-X3: find the cross-region loops of g and its direct item templates; give their members one rank. */
function crossLoops(g: Graph, late: boolean[], deps: (id: number) => number[], isNode: (r: number) => boolean): boolean {
  let found = false;
  let readersOf: number[][] | null = null;
  for (let a = 0; a < g.count; a++) {
    const T = g.template[a];
    if (T === null) continue;
    const lateReads = T.externals.filter((e) => e < g.count && late[e]);
    if (!lateReads.length) continue;
    if (readersOf === null) {
      readersOf = Array.from({ length: g.count }, () => [] as number[]);
      for (let id = 0; id < g.count; id++) if (isNode(id)) for (const r of deps(id)) if (isNode(r)) readersOf[r].push(id);
    }
    const into = readersOf;
    const fwd = reachable([a], (x) => into[x], g.count);
    for (const e of lateReads) if (!fwd[e]) unsupported(`a template read of a late occurrence at ${g.pointer[e]}`);
    const back = reachable(lateReads, (x) => deps(x).filter(isNode), g.count);
    const G: number[] = [];
    for (let x = 0; x < g.count; x++) if (fwd[x] && back[x]) G.push(x);
    const inG = new Uint8Array(g.count);
    for (const x of G) inG[x] = 1;
    const tDeps = (y: number) => depsOf(T, y).filter((r) => isRelationNode(T, r));
    const tReaders = Array.from({ length: T.count }, () => [] as number[]);
    for (let y = 0; y < T.count; y++) if (isRelationNode(T, y)) for (const r of tDeps(y)) tReaders[r].push(y);
    const direct: number[] = [];
    for (let y = 0; y < T.count; y++)
      if (isRelationNode(T, y) && T.reads[y].some((r) => r >= T.count && T.externals[r - T.count] < g.count && inG[T.externals[r - T.count]])) direct.push(y);
    const fwdT = reachable(direct, (y) => tReaders[y], T.count);
    const backT = reachable([0], tDeps, T.count);
    const Y: number[] = [];
    for (let y = 0; y < T.count; y++) {
      if (!fwdT[y]) continue;
      if (!backT[y]) unsupported(`a reader of a cross-region loop outside it at ${T.pointer[y]}`);
      Y.push(y);
    }
    for (const y of Y) if (T.kind[y] === FLAG || T.kind[y] === ARRAY || T.loopOf[y] >= 0) unsupported(`a cross-region loop through ${T.pointer[y]}`);
    for (const x of G) if (g.kind[x] === FLAG || g.loopOf[x] >= 0 || g.xmember[x] !== null) unsupported(`a cross-region loop through ${g.pointer[x]}`);
    let R = -1;
    for (const x of G) if (g.rank[x] > R) R = g.rank[x];
    const loop: XLoop = { g, array: a, G, T, Y };
    for (const x of G) (g.rank[x] = R), (g.xmember[x] = loop);
    for (const y of Y) (T.rank[y] = R), (T.xmember[y] = loop);
    found = true;
  }
  return found;
}

/** Public node: a view of one occurrence of one form; created on first access. */
export class ProbeNode {
  /** D-b: the generation of the occurrence this node was made for; a reused range makes it read as absent. */
  private readonly generation: number;
  constructor(private readonly form: Form, readonly id: number) {
    this.generation = form.gen[id];
  }
  get value(): unknown {
    if (this.form.gen[this.id] !== this.generation) return undefined;
    if (this.form.kind[this.id] === VIRTUAL) return this.form.groupValue(this.id);
    return this.form.published[this.id];
  }
  get isVisible(): boolean {
    const f = this.form;
    const flag = f.tmpl[this.id].flagOf[f.local[this.id]];
    return flag < 0 ? true : !!f.solved[f.inst[this.id][flag]];
  }
  get isActive(): boolean {
    return this.form.gen[this.id] === this.generation && this.form.live[this.id];
  }
  /** The budget error of the form's last operation: the exhausted loop's member paths, else null. */
  get error(): string[] | null {
    return this.form.error;
  }
  find(path: string): ProbeNode | null {
    return this.form.find(path);
  }
  setValue(value: unknown): void {
    if (this.form.gen[this.id] !== this.generation) return;
    this.form.write(this.id, value);
  }
  /** A write with automatic writes off for this input (E2). */
  setValueManual(value: unknown): void {
    this.form.write(this.id, value, true);
  }
  resetSubtree(): void {
    this.form.resetSubtree(this.id);
  }
  batch(run: () => void): void {
    this.form.batch(run);
  }
  /** The new item's node; null when the operation failed (D-a: the instance does not exist). */
  insert(index: number, value: unknown): ProbeNode | null {
    return this.form.insert(this.id, index, value);
  }
  push(value: unknown): ProbeNode | null {
    return this.form.insert(this.id, this.form.verbExtent(this.id), value);
  }
  remove(index: number): void {
    this.form.remove(this.id, index);
  }
  pop(): void {
    this.form.remove(this.id, this.form.verbExtent(this.id) - 1);
  }
  /** Probe 6c A1 (MODEL 86): every item leaves; at zero extent the value is kept. */
  clear(): void {
    this.form.clear(this.id);
  }
  /** Probe 6c A2 (MODEL 86): the refusal code of the last array verb, else null. */
  get verbRefusal(): string | null {
    return this.form.verbRefusal;
  }
  subscribe(listener: () => void): () => void {
    const list = (this.form.listeners[this.id] ??= []);
    list.push(listener);
    return () => {
      const at = list.indexOf(listener);
      if (at >= 0) list.splice(at, 1);
    };
  }
}

/**
 * One mounted form: state arrays by occurrence id. The form is one instance of its graph at ids 0..count-1; each
 * array item is an instance of the array's item template, allocated after them (R2).
 */
export class Form {
  /** Structure: template graph, local id and instance map (local index -> occurrence id) of each occurrence. */
  readonly tmpl: Graph[] = [];
  readonly local: number[] = [];
  readonly inst: number[][] = [];
  readonly rank: number[] = [];
  readonly parent: number[] = [];
  readonly depth: number[] = [];
  readonly kind: number[] = [];
  /** Source slot of each occurrence (MODEL line 84: one per address). */
  readonly slot: number[] = [];
  /** Node type of the instance that last held each address slot, -1 when none (MODEL lines 84 and 93). */
  readonly holder: number[] = [];
  /** Stored source by slot, as written (a derived field: its held value). */
  readonly stored: unknown[] = [];
  /** Read view of the solved state: a field's output, ⊥ (undefined) when it is not live; a flag's boolean. */
  readonly solved: unknown[] = [];
  /** What a node publishes: replaced at commit only when the solved value changed structurally. */
  readonly published: unknown[] = [];
  readonly live: boolean[] = [];
  readonly changedAt: number[] = [];
  readonly queuedAt: number[] = [];
  readonly builtAt: number[] = [];
  readonly listedAt: number[] = [];
  /** Revision that made the derived occurrence stale (whole write at an ancestor, or appearance). */
  readonly forcedAt: number[] = [];
  /** Operation in which the field appeared, and in which its default opportunity was used. */
  readonly appearedAt: number[] = [];
  readonly markedAt: number[] = [];
  readonly nodes: (ProbeNode | undefined)[] = [];
  readonly listeners: ((() => void)[] | undefined)[] = [];
  /** Array membership: the item instances' root occurrences in position order. */
  readonly items: (number[] | undefined)[] = [];
  /** Readers of an occurrence in item instances of an enclosed template (R2), registered per instance. */
  readonly extReaders: (Set<number> | undefined)[] = [];
  /** Comparison key K(p) of a loop member: its input tuple at the last successful Solve (MODEL line 202, L2). */
  readonly key: (unknown[] | undefined)[] = [];
  /** Stamp: the revision a loop (by its first member) ran in. */
  readonly loopRunAt: number[] = [];
  /**
   * Stamp (MODEL 208, 220): the revision in which an occurrence's result was last verified for its reads: found not
   * stale, or evaluated with a normal return that stored its key. Journaled with the key.
   */
  readonly verifiedAt: number[] = [];
  /**
   * The propagation work list carried between operations (MODEL 228): candidates reached without a verification; an
   * entry is pending while it is attached and reached later than it was verified, and every settlement starts from it.
   */
  private readonly pending: number[] = [];
  /** The budget error of the last operation: the exhausted loop's member paths (L5), else null. */
  error: string[] | null = null;
  /** D0: stamp of the operation in which a field's liveness first flipped; its liveness before (x0, scratch). */
  readonly flipOp: number[] = [];
  readonly wasLive: boolean[] = [];
  /** D0: stamp of the operation in which a field was live at the end of a Solve (membership of L). */
  readonly inLAt: number[] = [];
  /** Operation scratch: fields whose liveness flipped in this operation; journal length after the caller's install. */
  private readonly flipped: number[] = [];
  /** Operation scratch: fields that flipped since the end of the last Solve (D0). */
  private readonly solveFlips: number[] = [];
  private installMark = 0;
  /** Original data (MODEL lines 92, 411): the load data, and per item root the value that created it (⊥ for a whole write). */
  private loadData: unknown = undefined;
  readonly original: unknown[] = [];
  /** E2: the current operation runs with automatic writes off (operation scratch). */
  private manual = false;
  /** E1: batch nesting and, per notified node, its published value at the batch start (operation scratch). */
  private batchDepth = 0;
  private readonly batchBefore = new Map<number, unknown>();
  /**
   * Operation scratch (E1): every change an operation makes to persistent state as [array, index, earlier value]
   * (or [UNDO, function, 0]), replayed backwards when a loop exhausts so that the operation changes nothing.
   */
  private readonly journal: unknown[] = [];
  private journaling = false;
  /**
   * The injection baseline x_seen of each rule field (MODEL line 266, operation working memory, line 98): its
   * reading and attachment in the solved state the last layer saw; at an operation's start, x0.
   */
  readonly seenValue: unknown[] = [];
  readonly seenLive: boolean[] = [];
  /** Operation scratch: rule fields whose reading or attachment changed since the last layer, deduped by layer. */
  private readonly ruleTouched: number[] = [];
  readonly touchedAt: number[] = [];
  private layer = 0;
  /** Rule state (MODEL line 287): firings of each rule in this settlement, with the operation they count in. */
  readonly firedCount: number[] = [];
  readonly firedOp: number[] = [];
  /** Load protection (MODEL lines 387, 393; operation working memory): slots with an accepted initial value. */
  private readonly protectedSlots = new Set<number>();
  revision = 0;
  /** Operation counter (an operation spans several revisions when defaults fill). */
  operation = 0;
  /** Load scope (MODEL line 391): a derived field with a supplied initial value holds it. */
  private loading = false;
  private readonly initialHeld: boolean[] = [];
  private readonly heap: number[] = [];
  private readonly changed: number[] = [];
  /** Commit scratch: rebuilt container -> its direct children that changed or were rebuilt in this commit. */
  private readonly commitKids = new Map<number, number[]>();
  private readonly appeared: number[] = [];
  /** Operation scratch: the address slots the current operation's write supplied (cleared per operation). */
  private readonly supplied = new Set<number>();
  private readonly buckets: number[][] = [];

  /**
   * P5 (MODEL 126, 434): the edge publishes `source` and the pathwise difference of readings. Stamp: the operation
   * in which a slot's stored source was last set; operation scratch: the slots set in this operation (cleared by the
   * caller's head before each operation) and the occurrences the last commit published (values and flags).
   */
  readonly sourceAt: number[] = [];
  readonly sourceTouched: number[] = [];
  /** Operation scratch: the stored source of each touched slot at its first touch, parallel to `sourceTouched`. */
  readonly sourceBefore: unknown[] = [];
  lastNotify: readonly number[] = EMPTY_LIST as readonly number[];
  /** Called before a slot's stored source is set: keeps its value at the operation's first touch. */
  markSource(at: number) {
    if (this.sourceAt[at] === this.operation) return;
    // D-a: a failed operation leaves the stamp and the list as they were (journaled like every persistent write).
    if (this.journaling) {
      const previous = this.sourceAt[at];
      this.journal.push(SOURCE, () => { this.sourceAt[at] = previous; this.sourceTouched.pop(); this.sourceBefore.pop(); }, 0);
    }
    this.sourceAt[at] = this.operation;
    this.sourceTouched.push(at);
    this.sourceBefore.push(this.stored[at]);
  }

  /**
   * @param instrument - Check counters a differential script reads; absent in normal use (no counter on the path).
   */
  constructor(readonly graph: Graph, initial: unknown, context: Readonly<Record<string, unknown>> | undefined, private readonly instrument?: Instrument) {
    // Load: every formula, flag and gate evaluates; the root appears, and with it every admitted field.
    this.operation++;
    this.revision++;
    this.loading = true;
    this.changed.length = 0;
    this.appeared.length = 0;
    const map = this.instantiate(graph, null, -1, 0);
    this.installInitial(0, initial);
    for (const [name, slot] of graph.contextSlots) this.stored[slot] = this.solved[slot] = context?.[name];
    this.loadData = copyValue(initial);
    this.journaling = graph.hasLoop || graph.hasGate || graph.hasInject;
    this.installMark = 0;
    this.activate(graph, map);
    this.relive(0);
    this.settle();
    this.commitRules();
    this.journaling = false;
    this.journal.length = 0;
    this.loading = false;
    this.protectedSlots.clear();
    this.initialHeld.fill(false);
    this.changed.length = 0;
    for (let id = this.stored.length - 1; id >= 0; id--)
      if ((this.kind[id] === OBJECT || this.kind[id] === ARRAY) && this.live[id]) this.solved[id] = this.build(id);
    for (let id = 0; id < this.stored.length; id++) this.published[id] = this.solved[id];
    for (let id = 0; id < this.stored.length; id++) if (this.kind[id] === VIRTUAL && this.live[id]) this.published[id] = this.groupValue(id);
    this.supplied.clear();
  }

  node(id: number): ProbeNode {
    return (this.nodes[id] ??= new ProbeNode(this, id));
  }

  /** Allocate one instance of a graph: occurrences base..base+count-1 and its map (R2). */
  private instantiate(T: Graph, enclosing: number[] | null, up: number, depth0: number): number[] {
    // D-b: a range freed by an earlier operation's retirement is taken first; D-a: the take is undone on abort.
    const free = this.freeRanges.get(T);
    const reused = free !== undefined && free.length > 0;
    const base = reused ? free!.pop()! : this.stored.length;
    if (reused && this.journaling) this.journal.push(UNDO, () => free!.push(base), 0);
    const c = T.count;
    const map = new Array<number>(c + T.externals.length);
    for (let i = 0; i < c; i++) map[i] = base + i;
    for (let e = 0; e < T.externals.length; e++) map[c + e] = enclosing![T.externals[e]];
    for (let i = 0; i < c; i++) {
      const p = T.parent[i];
      const at = base + i;
      this.gen[at] = reused ? this.gen[at] + 1 : 0;
      this.pos[at] = -1;
      this.tmpl[at] = T;
      this.local[at] = i;
      this.inst[at] = map;
      this.rank[at] = T.rank[i];
      this.parent[at] = p >= 0 ? map[p] : i === 0 ? up : -1;
      this.depth[at] = depth0 + T.depth[i];
      this.kind[at] = T.kind[i];
      this.slot[at] = map[T.slot[i]];
      this.holder[at] = -1;
      this.holderOp[at] = -1;
      this.markSource(at); this.stored[at] = undefined;
      this.solved[at] = undefined;
      this.published[at] = undefined;
      this.live[at] = false;
      this.changedAt[at] = 0;
      this.queuedAt[at] = -1;
      this.builtAt[at] = -1;
      this.listedAt[at] = -1;
      this.forcedAt[at] = -1;
      this.appearedAt[at] = -1;
      this.markedAt[at] = -1;
      this.initialHeld[at] = false;
      this.original[at] = undefined;
      this.nodes[at] = undefined;
      this.listeners[at] = undefined;
      this.items[at] = T.kind[i] === ARRAY ? [] : undefined;
      this.extReaders[at] = undefined;
      this.key[at] = undefined;
      this.loopRunAt[at] = -1;
      this.verifiedAt[at] = -1;
      this.seenValue[at] = undefined;
      this.seenLive[at] = false;
      this.touchedAt[at] = -1;
      this.firedCount[at] = 0;
      this.firedOp[at] = -1;
      this.flipOp[at] = -1;
      this.wasLive[at] = false;
      this.inLAt[at] = -1;
      this.extrasSrc[at] = undefined;
      this.extrasList[at] = null;
    }
    for (let i = 0; i < c; i++) {
      if (!T.formula[i]) continue;
      const reads = T.reads[i];
      for (let j = 0; j < reads.length; j++) if (reads[j] >= c) {
        const set = (this.extReaders[map[reads[j]]] ??= new Set());
        set.add(base + i);
        if (this.journaling) this.journal.push(UNDO, () => set.delete(base + i), 0);
      }
    }
    return map;
  }

  /** Every formula, flag and gate of a new instance evaluates in the next propagation. */
  private activate(T: Graph, map: number[]) {
    for (let i = 0; i < T.count; i++) {
      if (!T.formula[i]) continue;
      const id = map[i];
      if (this.loading && T.kind[i] === LEAF && this.readOf(id, this.stored[this.slot[id]]) !== undefined) this.initialHeld[id] = true;
      this.forcedAt[id] = this.revision;
      this.enqueue(id);
    }
  }

  /** D-b: free ranges by template, and the instances retired by the current operation (freed at its commit). */
  private readonly freeRanges = new Map<Graph, number[]>();
  private readonly retiredNow: [Graph, number][] = [];
  /** D-b: generation of each occurrence (grows when its range is reused); D-c: position of an item root in its array. */
  readonly gen: number[] = [];
  readonly pos: number[] = [];
  /** X1: per address slot, the stored object the extras were read from and the extras ([key, copy] pairs or null). */
  readonly extrasSrc: unknown[] = [];
  readonly extrasList: ([string, unknown][] | null)[] = [];

  /** A fresh item instance of an array with its supplied source (R4); it is not yet live. */
  private createItem(array: number, value: unknown, original: unknown, position: number): number {
    const T = this.templateAt(array, position);
    const map = this.instantiate(T, this.inst[array], array, this.depth[array] + 1);
    // Probe 6c A6 (MODEL 411): items nested in a slot created without original data have none either.
    this.installInitial(map[0], value, original !== undefined);
    this.original[map[0]] = copyValue(original);
    this.activate(T, map);
    return map[0];
  }

  /** T1: the template of position i of an array occurrence: its prefix template, else the tail. */
  private templateAt(array: number, i: number): Graph {
    const pre = this.tmpl[array].prefix[this.local[array]];
    return pre !== null && i < pre.length ? pre[i] : this.tmpl[array].template[this.local[array]]!;
  }

  /** T4: a tuple whose extent falls below its prefix vacates prefix places (Q6): unsupported here. */
  private checkPrefix(array: number, length: number) {
    const pre = this.tmpl[array].prefix[this.local[array]];
    if (pre !== null && length < pre.length) unsupported(`a vacated prefix place at ${this.pathOf(array)} (Q6)`);
  }

  /**
   * T2: after a list edit at `from`, each position i >= from whose instance has another template than position i
   * gets a fresh instance of its template with the moved source and no original data.
   */
  private shiftTemplates(array: number, from: number) {
    if (this.tmpl[array].prefix[this.local[array]] === null) return;
    const list = this.items[array]!;
    for (let i = from; i < list.length; i++) {
      const old = list[i];
      if (this.tmpl[old] === this.templateAt(array, i)) continue;
      const moved = this.sourceOf(old);
      this.retire(old);
      const id = this.createItem(array, moved, undefined, i);
      list[i] = id;
      this.pos[id] = i;
      this.relive(id);
    }
  }

  /** T2: the source an instance carries when it moves: its own and its descendants' stored sources. */
  private sourceOf(id: number): unknown {
    const at = this.slot[id];
    const kind = this.kind[id];
    if (kind === LEAF) return copyValue(this.stored[at]);
    if (kind === ARRAY) return this.items[id]!.map((x) => this.sourceOf(x));
    const base = this.stored[at];
    if (base !== undefined && !isRecord(base)) return copyValue(base);
    const T = this.tmpl[id];
    const byKey = T.childByKey[this.local[id]]!;
    const out: Record<string, unknown> = {};
    if (isRecord(base)) for (const k of Object.keys(base)) if (!byKey.has(k) && base[k] !== undefined) out[k] = copyValue(base[k]);
    const m = this.inst[id];
    for (const [name, list] of byKey) {
      if (this.kind[m[list[0]]] === VIRTUAL) continue;
      let c = m[list[0]];
      for (const x of list) if (this.live[m[x]]) c = m[x];
      const v = this.sourceOf(c);
      if (v !== undefined) out[name] = v;
    }
    return base === undefined && isEmptyObject(out) ? undefined : out;
  }

  /** End an item instance and the instances it owns: it leaves with its sources (MODEL line 86). */
  private retire(item: number) {
    const map = this.inst[item];
    const T = this.tmpl[item];
    this.retiredNow.push([T, map[0]]);
    for (let i = 0; i < T.count; i++) {
      const id = map[i];
      if (this.kind[id] === ARRAY) for (const sub of this.items[id]!) this.retire(sub);
      if (this.journaling) this.journal.push(this.live, id, this.live[id], this.solved, id, this.solved[id]);
      this.live[id] = false;
      this.solved[id] = undefined;
      if (T.formula[i]) for (const k of T.reads[i]) if (k >= T.count) {
        const set = this.extReaders[map[k]]!;
        set.delete(id);
        if (this.journaling) this.journal.push(UNDO, () => set.add(id), 0);
      }
    }
  }

  /** The live occurrence of a child name, -1 when none is live. */
  private liveChild(id: number, key: string): number {
    const list = this.tmpl[id].childByKey[this.local[id]]!.get(key);
    if (list === undefined) return -1;
    const m = this.inst[id];
    for (let i = 0; i < list.length; i++) if (this.live[m[list[i]]]) return m[list[i]];
    return -1;
  }

  /** Resolve an absolute pointer to a live field by walking object keys and array indices from the root. */
  find(path: string): ProbeNode | null {
    if (path === '' || path === '/') return this.node(0);
    if (path[0] !== '/') return null;
    let id = 0;
    let from = 1;
    while (from <= path.length) {
      let to = path.indexOf('/', from);
      if (to < 0) to = path.length;
      const segment = path.slice(from, to);
      const kind = this.kind[id];
      if (kind === OBJECT) {
        id = this.liveChild(id, segment);
        if (id < 0) return null;
      } else if (kind === ARRAY) {
        const next = this.items[id]![Number(segment)];
        if (next === undefined || String(Number(segment)) !== segment || !this.live[next]) return null;
        id = next;
      } else return null;
      from = to + 1;
    }
    return this.node(id);
  }

  /** Store the load data or an item's supplied value: every declared field takes its portion, live or not. */
  /**
   * Probe 6c A6 (MODEL 411: "An item slot's original is the portion of the load data that created it, the value
   * supplied at insertion, or absence for a slot created by a whole write, including every item of an array the write
   * recreates"): `withOriginal` is false inside an item that a whole write or a template shift created.
   */
  private installInitial(id: number, value: unknown, withOriginal = true) {
    const kind = this.kind[id];
    this.markSource(this.slot[id]); this.stored[this.slot[id]] = value;
    if (kind === LEAF) {
      this.stored[this.slot[id]] = copyValue(this.emptyItem(id, value));
      if (this.loading && this.readOf(id, value) !== undefined) this.protectedSlots.add(this.slot[id]);
      return;
    }
    if (kind === ARRAY) {
      // A non-array source is rejected and admits no items (MODEL line 110); a bare array has none (X5).
      if (this.tmpl[id].template[this.local[id]] === null) return;
      const next = Array.isArray(value) ? value : EMPTY_LIST;
      this.checkPrefix(id, next.length);
      // MODEL 387, 411: a load aligns the item slots with its data by index: an item at a position the data keeps stays
      // with its identity and takes that position's original; positions past the data end; new positions start fresh.
      const list = this.items[id]!;
      while (list.length > next.length) this.retire(list.pop()!);
      for (let i = 0; i < list.length; i++) {
        this.installInitial(list[i], next[i], withOriginal);
        this.original[list[i]] = withOriginal ? copyValue(next[i]) : undefined;
      }
      for (let i = list.length; i < next.length; i++) {
        const item = this.createItem(id, next[i], withOriginal ? next[i] : undefined, i);
        this.pos[item] = list.push(item) - 1;
      }
      return;
    }
    // A non-object at an object field is rejected and admits the same children as an absent source (line 110).
    const record = isRecord(value) ? value : undefined;
    const T = this.tmpl[id];
    const m = this.inst[id];
    for (const child of T.children[this.local[id]]) this.installInitial(m[child], record?.[T.key[child]], withOriginal);
  }

  /** A container's output (R5): live children's outputs; an empty container child is omitted (`omitEmpty`). */
  private build(id: number): unknown {
    if (this.kind[id] === ARRAY && this.tmpl[id].template[this.local[id]] === null) {
      // X5: a bare array publishes a copy of its source's positions.
      const v = this.stored[this.slot[id]];
      return Array.isArray(v) ? v.map(copyValue) : [];
    }
    if (this.kind[id] === ARRAY) {
      const list = this.items[id]!;
      const out = new Array(list.length);
      for (let i = 0; i < list.length; i++) {
        const v = this.solved[list[i]];
        out[i] = v !== undefined && v !== '' ? v : placeholder(this.tmpl[list[i]].ntype[this.local[list[i]]]);
      }
      return out;
    }
    const T = this.tmpl[id];
    const m = this.inst[id];
    const out: Record<string, unknown> = {};
    // X1, X2: the live children's outputs in authored order, then the undeclared keys held with the slot in their
    // stored order (key order as the product assembles it: behaviors/objectBehavior/branch/utils/assembleObjectValue.ts:62-78).
    const at = this.slot[id];
    if (this.stored[at] !== this.extrasSrc[at]) this.readExtras(id, at);
    const children = T.children[this.local[id]];
    for (let i = 0; i < children.length; i++) {
      const child = m[children[i]];
      const value = this.solved[child];
      if (value === undefined) continue;
      if (value === '' || (typeof value === 'object' && value !== null && isEmptyOutput(value))) continue;
      out[T.key[children[i]]] = value;
    }
    const extras = this.extrasList[at];
    if (extras !== null) for (let i = 0; i < extras.length; i++) out[extras[i][0]] = extras[i][1];
    return out;
  }

  /**
   * R5 at commit, one pass: an object container whose previous output `prev` was built from the same extras and whose
   * changed direct children (`kids`) keep their presence is that output with those children's keys patched (a copy
   * only when one differs, else `prev` itself), which equals `build` followed by `shallowSame` against `prev` in values,
   * key order and identity. Returns `undefined` when the shape may differ (a child enters or leaves the output, the
   * slot's stored object changed, or a kid is not a direct output child); the caller then builds in full.
   */
  private patch(id: number, prev: unknown, kids: number[]): unknown {
    if (prev === null || typeof prev !== 'object' || Array.isArray(prev)) return undefined;
    const at = this.slot[id];
    if (this.stored[at] !== this.extrasSrc[at]) return undefined;
    let out: Record<string, unknown> | undefined;
    for (let i = 0; i < kids.length; i++) {
      const kid = kids[i];
      const kind = this.kind[kid];
      if (this.parent[kid] !== id || (kind !== LEAF && kind !== OBJECT && kind !== ARRAY)) return undefined;
      const key = this.tmpl[kid].key[this.local[kid]];
      let value = this.solved[kid];
      if (value === '' || (typeof value === 'object' && value !== null && isEmptyOutput(value))) value = undefined;
      const had = Object.prototype.hasOwnProperty.call(prev, key);
      if (had !== (value !== undefined)) return undefined;
      if (!had || same((prev as any)[key], value)) continue;
      if (out === undefined) {
        out = { ...(prev as Record<string, unknown>) };
      }
      out[key] = value;
    }
    return out ?? prev;
  }

  /** X1: read the undeclared keys of the object stored at a slot (cached by the stored object's identity). */
  private readExtras(id: number, at: number) {
    const src = this.stored[at];
    this.extrasSrc[at] = src;
    let list: [string, unknown][] | null = null;
    if (isRecord(src)) {
      const declared = this.tmpl[id].childByKey[this.local[id]]!;
      for (const k of Object.keys(src)) if (!declared.has(k) && src[k] !== undefined) (list ??= []).push([k, copyValue(src[k])]);
    }
    this.extrasList[at] = list;
    if (this.instrument && (list !== null)) this.instrument.extrasSeen++;
  }

  /** Set a live number field's read value; a value `same` as the current one changes nothing. */
  private setLeaf(id: number, value: unknown) {
    if (same(this.solved[id], value)) return;
    // S1: readers consume the value at the path; a local change that leaves it equal reaches only the commit.
    const quiet = same(this.viewOf(id, this.solved[id]), this.viewOf(id, value));
    if (this.journaling) this.journal.push(this.solved, id, this.solved[id]);
    this.solved[id] = value;
    if (this.tmpl[id].inject[this.local[id]] !== null) this.touch(id);
    if (quiet) {
      if (this.instrument) this.instrument.quietChanges++;
      this.list(id);
      return;
    }
    this.markChanged(id);
    this.enqueueReaders(id);
  }

  private markChanged(id: number) {
    this.list(id);
    // C3: a produced container's output is decided at its rank; its readers see a change only if it differs.
    if (this.tmpl[id].produced[this.local[id]]) {
      this.enqueue(id);
      return;
    }
    if (this.journaling) this.journal.push(this.changedAt, id, this.changedAt[id]);
    this.changedAt[id] = this.revision;
    const up = this.parent[id];
    if (up >= 0 && this.tmpl[up].produced[this.local[up]]) this.enqueue(up);
  }

  /** C3: produce a container's output during Solve; a structural change reaches its readers and its parent. */
  private produce(id: number, rev: number) {
    const out = this.live[id] ? this.build(id) : undefined;
    const cur = this.solved[id];
    if (out === undefined ? cur === undefined : shallowSame(out, cur)) return;
    if (this.journaling) this.journal.push(this.solved, id, cur, this.changedAt, id, this.changedAt[id]);
    this.solved[id] = out;
    this.changedAt[id] = rev;
    if (this.instrument) this.instrument.producedChanges++;
    this.enqueueReaders(id);
    const up = this.parent[id];
    if (up >= 0 && this.tmpl[up].produced[this.local[up]]) this.enqueue(up);
  }

  /** Record an occurrence for the commit's rebuild and notification, once per revision. */
  private list(id: number) {
    if (this.listedAt[id] !== this.operation) this.changed.push(id);
    this.listedAt[id] = this.operation;
  }

  /**
   * Install a write into the stored sources. A whole write of an object sets the keys it names, clears the sources
   * of live descendants it does not name and keeps those of fields that are not live (MODEL How a write is judged);
   * it makes every live derived descendant stale. An array aligns its items by index (R4).
   */
  /**
   * C5 (MODEL 84, rule written before this edit): an install at p by a caller write, a default fill, an injection or
   * a group member write creates the containers above p: every ancestor slot whose stored source is not a plain object
   * takes a fresh empty object (reference: scratchc/r1-presence.mts R1, R1c-R1e). A derived evaluation is not an
   * install and creates none (R1b).
   */
  private installAt(id: number, value: unknown, whole: boolean) {
    this.createContainers(id);
    this.install(id, value, whole);
  }

  /** C5: the containers above an installed slot (also for a subtree reset at p, MODEL 411; reference R2). */
  private createContainers(id: number) {
    for (let up = this.parent[id]; up >= 0 && this.kind[up] === OBJECT; up = this.parent[up]) {
      const at = this.slot[up];
      if (isRecord(this.stored[at])) continue;
      this.setStored(at, {});
    }
  }

  private install(id: number, value: unknown, whole: boolean) {
    const T = this.tmpl[id];
    const l = this.local[id];
    const kind = this.kind[id];
    const at = this.slot[id];
    if (value !== undefined) this.supplied.add(at);
    if (kind === LEAF) {
      if (whole && T.formula[l]) {
        // The written value becomes the held source, and an unnamed live field's source is cleared (MODEL line
        // 280); the stale rule then decides the value (MODEL line 337).
        if (!same(this.stored[at], value)) {
          if (this.journaling) this.journal.push(this.stored, at, this.stored[at]);
          this.markSource(at); this.stored[at] = copyValue(value);
        }
        if (this.live[id]) {
          this.forcedAt[id] = this.revision;
          this.enqueue(id);
        }
        return;
      }
      value = this.emptyItem(id, value);
      if (!same(this.stored[at], value)) {
        if (this.journaling) this.journal.push(this.stored, at, this.stored[at]);
        this.markSource(at); this.stored[at] = copyValue(value);
      }
      if (this.live[id]) this.setLeaf(id, this.readOf(id, this.stored[at]));
      return;
    }
    if (kind === ARRAY && T.template[l] === null) {
      // X5: a whole write replaces a bare array's source.
      this.setStored(at, value);
      this.markChanged(id);
      return;
    }
    if (kind === ARRAY) {
      if (this.journaling) this.journal.push(this.stored, at, this.stored[at], this.items, id, this.items[id]!.slice());
      this.markSource(at); this.stored[at] = value;
      const list = this.items[id]!;
      const next = Array.isArray(value) ? value : EMPTY_LIST;
      this.checkPrefix(id, next.length);
      let extent = false;
      while (list.length > next.length) {
        this.retire(list.pop()!);
        extent = true;
      }
      for (let i = 0; i < list.length; i++) this.install(list[i], next[i], true);
      for (let i = list.length; i < next.length; i++) {
        const item = this.createItem(id, next[i], undefined, i);
        this.pos[item] = list.push(item) - 1;
        this.relive(item);
        extent = true;
      }
      if (extent) this.markChanged(id);
      return;
    }
    // The address slot takes the value as written; a non-object names none of the descendants (line 280).
    if (this.journaling) this.journal.push(this.stored, at, this.stored[at]);
    this.markSource(at); this.stored[at] = value;
    const record = isRecord(value) ? value : EMPTY;
    const m = this.inst[id];
    // X1: a whole write replaces the extras; the object is rebuilt when it had or now has any.
    let extra = this.extrasList[at] !== null;
    if (!extra) for (const k in record) if (!T.childByKey[l]!.has(k) && record[k] !== undefined) extra = true;
    if (extra && this.live[id]) this.markChanged(id);
    for (const [name, list] of T.childByKey[l]!) {
      if (this.kind[m[list[0]]] === VIRTUAL) continue;
      const supplied = record[name];
      let named = supplied !== undefined;
      if (!named) for (let i = 0; i < list.length; i++) if (this.live[m[list[i]]]) named = true;
      if (named) for (let i = 0; i < list.length; i++) this.install(m[list[i]], supplied, true);
    }
  }

  /**
   * Recompute a field's liveness from its parent and gates; on a change, update its read value and its subtree.
   * Appearance makes a derived field stale and opens a default opportunity; departure keeps the source.
   */
  private relive(id: number) {
    if (this.kind[id] === VIRTUAL) return this.reliveGroup(id);
    const T = this.tmpl[id];
    const l = this.local[id];
    const m = this.inst[id];
    const up = this.parent[id];
    let on = (up < 0 || this.live[up]) && this.eligible(T, l, m);
    // G4: the first selected declaration at an address supplies the field; a later one of another node type does not.
    const before = T.twinsBefore[l];
    if (on && before !== null) for (let i = 0; i < before.length; i++) if (this.eligible(T, before[i], m)) on = false;
    const after = T.twinsAfter[l];
    if (on === this.live[id]) {
      if (after !== null) for (let i = 0; i < after.length; i++) this.relive(m[after[i]]);
      return;
    }
    if (this.journaling) this.journal.push(this.live, id, this.live[id]);
    if (this.graph.hasGate) {
      if (this.flipOp[id] !== this.operation) {
        this.flipOp[id] = this.operation;
        this.wasLive[id] = this.live[id];
        this.flipped.push(id);
      }
      this.solveFlips.push(id);
    }
    this.live[id] = on;
    if (T.inject[l] !== null) this.touch(id);
    const kind = this.kind[id];
    // A1: a field appears only when it was not live at operation entry (x0 is tracked when the graph has a gate).
    const appears = on && (!this.graph.hasGate || !this.wasLive[id]);
    if (on) {
      if (appears) {
        if (this.journaling) this.journal.push(this.appearedAt, id, this.appearedAt[id]);
        this.appearedAt[id] = this.operation;
        this.appeared.push(id);
      }
      this.admit(id);
    }
    if (after !== null) for (let i = 0; i < after.length; i++) this.relive(m[after[i]]);
    if (kind === LEAF) {
      // MODEL 208: an inactive field forgets its key.
      if (!on && this.key[id] !== undefined) {
        if (this.journaling) this.journal.push(this.key, id, this.key[id]);
        this.key[id] = undefined;
      }
      if (!on) this.setLeaf(id, undefined);
      else if (T.formula[l]) {
        if (appears) this.forcedAt[id] = this.revision;
        else this.setLeaf(id, this.readOf(id, this.stored[this.slot[id]]));
        this.enqueue(id);
      } else this.setLeaf(id, this.readOf(id, this.stored[this.slot[id]]));
      return;
    }
    if (!on && !T.produced[l]) {
      if (this.journaling) this.journal.push(this.solved, id, this.solved[id]);
      this.solved[id] = undefined;
    }
    this.markChanged(id);
    if (kind === ARRAY) {
      for (const item of this.items[id]!) this.relive(item);
      return;
    }
    const children = T.children[l];
    for (let i = 0; i < children.length; i++) this.relive(m[children[i]]);
    const groups = T.groups[l];
    for (let i = 0; i < groups.length; i++) this.reliveGroup(m[groups[i]]);
  }

  /** V6: a group node is live while its owner is and its active (if declared) holds; V8, V9 follow a change. */
  private reliveGroup(v: number) {
    const on = this.live[this.parent[v]] && this.eligible(this.tmpl[v], this.local[v], this.inst[v]);
    if (on === this.live[v]) return;
    if (this.journaling) this.journal.push(this.live, v, this.live[v]);
    this.live[v] = on;
    this.list(v);
    if (this.tmpl[v].inject[this.local[v]] !== null) this.touch(v);
  }

  /** V2: the tuple of the members' local readings, undefined for a member that is not live. */
  groupValue(id: number): unknown[] {
    const up = this.parent[id];
    return this.tmpl[id].members[this.local[id]]!.map((name) => {
      const c = this.liveChild(up, name);
      return c < 0 ? undefined : this.published[c];
    });
  }

  /** Own gate and any branch gate of a declaration hold (G4 eligibility; the parent's liveness is checked apart). */
  private eligible(T: Graph, l: number, m: number[]): boolean {
    const own = T.ownGate[l];
    if (own >= 0 && this.solved[m[own]] !== true) return false;
    const gates = T.branchGates[l];
    if (gates === null) return true;
    for (let i = 0; i < gates.length; i++) if (this.solved[m[gates[i]]] === true) return true;
    return false;
  }

  /**
   * Admission of an instance at its address (MODEL line 84): a different node type than the slot's holder is the
   * departure without retention of the old instance and the entry of a fresh one, which takes only the portion
   * this operation supplied, else nothing.
   */
  private admit(id: number) {
    const at = this.slot[id];
    // H2: the comparison is with the holder at operation entry, not one an intermediate admission set.
    const held = this.holderOp[at] === this.operation ? this.holderEntry[at] : this.holder[at];
    const ntype = this.tmpl[id].ntype[this.local[id]];
    const before = this.holder[at];
    this.setHolder(at, ntype);
    if (held < 0 || held === ntype) return this.takeBack(at);
    const up = this.parent[id];
    const mu = this.inst[up];
    const list = this.tmpl[up].childByKey[this.local[up]]!.get(this.tmpl[id].key[this.local[id]])!;
    const saved: unknown[] = [at, this.stored[at], before];
    for (const other of list) if (mu[other] !== id) this.setAside(mu[other], false, saved);
    this.setAside(id, true, saved);
    const aside: Aside = { at, entering: id, entry: held, saved };
    this.asides.push(aside);
    if (this.journaling) this.journal.push(ASIDE, () => this.dropAside(aside), 0);
  }

  /**
   * MODEL 84 (operation scratch): kept subtrees set aside by an admission of another node type in this operation:
   * the address, the entering occurrence, the node type that held the address at entry, and [slot, source, holder]
   * triples as they were before the admission (the address's own first).
   */
  private readonly asides: Aside[] = [];

  /** Remove a set-aside record (its sources are not restored). */
  private dropAside(aside: Aside) {
    const i = this.asides.indexOf(aside);
    if (i >= 0) this.asides.splice(i, 1);
  }

  /**
   * MODEL 84 "Readmission takes over a kept source only at the same node type": the entry node type, admitted again at
   * `at` in this operation, takes back what an intermediate admission set aside there.
   */
  private takeBack(at: number) {
    for (let k = this.asides.length - 1; k >= 0; k--) {
      const aside = this.asides[k];
      if (aside.at !== at) continue;
      this.restoreAside(aside, false);
      this.asides.splice(k, 1);
      if (this.journaling) this.journal.push(ASIDE, () => this.asides.splice(k, 0, aside), 0);
    }
  }

  /** Put a set-aside subtree's sources back (and its holders; the address's own holder only when `own`). */
  private restoreAside(aside: Aside, own: boolean) {
    const s = aside.saved;
    for (let i = s.length - 3; i >= 0; i -= 3) {
      const slot = s[i] as number;
      if (!same(this.stored[slot], s[i + 1])) this.setStored(slot, s[i + 1]);
      if (i > 0 || own) this.setHolder(slot, s[i + 2] as number);
    }
  }

  /**
   * MODEL 84, decided once at the commit checkpoint: a set-aside subtree is discarded when an instance of a node type
   * other than the address's entry holder is live there at commit; otherwise its sources and holders return.
   */
  private resolveAsides() {
    const asides = this.asides;
    for (let k = asides.length - 1; k >= 0; k--) {
      const aside = asides[k];
      const id = aside.entering;
      const up = this.parent[id];
      const mu = this.inst[up];
      const list = this.tmpl[up].childByKey[this.local[up]]!.get(this.tmpl[id].key[this.local[id]])!;
      let other = false;
      for (const twin of list) if (this.live[mu[twin]] && this.tmpl[up].ntype[twin] !== aside.entry) other = true;
      if (!other) this.restoreAside(aside, true);
    }
    asides.length = 0;
  }

  /** H2: set a slot's holder (journaled), keeping the holder it had at operation entry. */
  private setHolder(at: number, ntype: number) {
    if (this.holderOp[at] !== this.operation) {
      this.holderOp[at] = this.operation;
      this.holderEntry[at] = this.holder[at];
    }
    if (this.journaling) this.journal.push(this.holder, at, this.holder[at]);
    this.holder[at] = ntype;
  }

  /** H2 (operation scratch): the operation in which a slot's holder first changed, and its holder before that. */
  private readonly holderOp: number[] = [];
  private readonly holderEntry: number[] = [];

  /**
   * Set aside the slots under an occurrence (and its own when `self`), keeping what this operation supplied: each
   * descendant slot is recorded in `saved` as [slot, source, holder] before it reads ⊥ with no holder.
   */
  private setAside(id: number, self: boolean, saved: unknown[]) {
    const at = this.slot[id];
    if (self && !this.supplied.has(at)) {
      if (this.journaling) this.journal.push(this.stored, at, this.stored[at]);
      this.markSource(at); this.stored[at] = undefined;
    }
    if (this.kind[id] !== OBJECT) return;
    const T = this.tmpl[id];
    const m = this.inst[id];
    const children = T.children[this.local[id]];
    for (let i = 0; i < children.length; i++) {
      const child = m[children[i]];
      const slot = this.slot[child];
      saved.push(slot, this.stored[slot], this.holder[slot]);
      this.setHolder(slot, -1);
      this.setAside(child, true, saved);
    }
  }

  private enqueueReaders(id: number) {
    const readers = this.tmpl[id].readers[this.local[id]];
    const m = this.inst[id];
    if (readers !== undefined) for (let i = 0; i < readers.length; i++) this.enqueue(m[readers[i]]);
    const outer = this.extReaders[id];
    if (outer !== undefined) for (const r of outer) this.enqueue(r);
  }

  /** Add a formula occurrence once per revision to a binary min-heap keyed by rank. */
  private enqueue(r: number) {
    if (this.queuedAt[r] === this.revision) return;
    this.queuedAt[r] = this.revision;
    const rank = this.rank;
    const heap = this.heap;
    let at = heap.length;
    heap.push(r);
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (rank[heap[up]] <= rank[r]) break;
      heap[at] = heap[up];
      at = up;
    }
    heap[at] = r;
  }

  private popLowestRank(): number {
    const heap = this.heap;
    const rank = this.rank;
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      let at = 0;
      for (;;) {
        const l = 2 * at + 1;
        if (l >= heap.length) break;
        const c = l + 1 < heap.length && rank[heap[l + 1]] < rank[heap[l]] ? l + 1 : l;
        if (rank[heap[c]] >= rank[last]) break;
        heap[at] = heap[c];
        at = c;
      }
      heap[at] = last;
    }
    return top;
  }

  /** Solve by propagation: re-evaluate reached formulas, flags and gates in rank order. */
  private propagate() {
    const rev = this.revision;
    while (this.heap.length) {
      const d = this.popLowestRank();
      const kind = this.kind[d];
      if (kind === OBJECT || kind === ARRAY) {
        this.produce(d, rev);
        continue;
      }
      if (kind === LEAF && !this.live[d]) continue;
      const T = this.tmpl[d];
      const l = this.local[d];
      if (T.xmember[l] !== null || T.loopOf[l] >= 0) {
        this.runLoop(d);
        continue;
      }
      const c = this.consumed(d);
      if (!this.isStale(d, c)) {
        this.verify(d);
        continue;
      }
      const raw = this.evaluate(d, c);
      this.store(d, c, raw);
      if (this.verifiedAt[d] !== rev) this.pending.push(d);
      if (kind === LEAF) {
        this.setLeaf(d, this.readOf(d, this.stored[this.slot[d]]));
        continue;
      }
      // MODEL 228: a throwing flag or gate contributes nothing in this solved state.
      if (!this.decide(d, raw === true) || kind === FLAG) continue;
      // V7: a member formula reads its group's active gate as a value (attachment makes it stale).
      if (T.readers[l].length) this.enqueueReaders(d);
    }
    // D0: a field that flipped in this Solve and is live at its end is in L.
    const flips = this.solveFlips;
    for (let i = 0; i < flips.length; i++) if (this.live[flips[i]]) this.inLAt[flips[i]] = this.operation;
    flips.length = 0;
  }

  /**
   * The commit rules (D1, D2; MODEL The commit, lines 355-356) over the fields whose liveness flipped: an instance
   * inactive in x0 and at commit that was in L gets its source back from S0 ⊕ w; a departing field takes its own
   * departure setting, else that of its nearest departing ancestor with one.
   */
  private commitRules() {
    const flipped = this.flipped;
    if (flipped.length === 0) return;
    // MODEL 345: commit rules apply to a committed solution; the diagnostic readings of a failed first Solve are none.
    if (this.diagnostic) {
      flipped.length = 0;
      return;
    }
    flipped.sort((a, b) => a - b);
    const op = this.operation;
    let first: Map<number, unknown> | null = null;
    for (let i = 0; i < flipped.length; i++) {
      const id = flipped[i];
      if (this.live[id]) continue;
      const at = this.slot[id];
      if (!this.wasLive[id]) {
        if (this.inLAt[id] !== op) continue;
        if (first === null) {
          first = new Map();
          const j = this.journal;
          for (let k = this.installMark; k < j.length; k += 3)
            if (j[k] === this.stored && !first.has(j[k + 1] as number)) first.set(j[k + 1] as number, j[k + 2]);
        }
        if (first.has(at)) {
          if (this.instrument) this.instrument.restores++;
          this.setStored(at, first.get(at));
        }
        continue;
      }
      // A departure without retention: another node type holds the slot now (MODEL line 84), so no setting applies.
      if (this.holder[at] !== this.tmpl[id].ntype[this.local[id]]) continue;
      let owner = id;
      const path: string[] = [];
      while (this.tmpl[owner].unset[this.local[owner]] === undefined && !this.tmpl[owner].hasInactiveValue[this.local[owner]]) {
        const up = this.parent[owner];
        if (up < 0 || this.flipOp[up] !== op || !this.wasLive[up] || this.live[up]) {
          owner = -1;
          break;
        }
        path.push(this.kind[up] === ARRAY ? String(this.pos[owner]) : this.tmpl[owner].key[this.local[owner]]);
        owner = up;
      }
      if (owner < 0) continue;
      const T = this.tmpl[owner];
      const l = this.local[owner];
      if (this.manual) continue;
      if (this.instrument && (T.unset[l] === true || T.hasInactiveValue[l])) this.instrument.departures++;
      if (T.unset[l] === true) this.setStored(at, undefined);
      else if (T.hasInactiveValue[l]) {
        let part: unknown = T.inactiveValue[l];
        for (let k = path.length - 1; k >= 0; k--) part = isRecord(part) || Array.isArray(part) ? (part as any)[path[k]] : undefined;
        this.setStored(at, copyValue(part));
      }
    }
    flipped.length = 0;
  }

  /** Set a slot's stored source, journaled. */
  private setStored(at: number, value: unknown) {
    if (this.journaling) this.journal.push(this.stored, at, this.stored[at]);
    this.markSource(at); this.stored[at] = value;
  }

  /**
   * MODEL 202, 220: the facts occurrence `d` consumes now (its reads' outputs, by read index).
   * @param d - A derived field, flag, gate or loop member.
   * @returns A new tuple `c`; it becomes the key K(d) when stored.
   */
  private consumed(d: number): unknown[] {
    const reads = this.tmpl[d].reads[this.local[d]];
    const m = this.inst[d];
    const c = new Array<unknown>(reads.length);
    for (let i = 0; i < reads.length; i++) c[i] = this.outAt(m[reads[i]]);
    return c;
  }

  /**
   * MODEL 202, 220, 222: whether `d`'s kept result may not be used for the facts `c`: it is forced in this revision
   * (appearance, or a whole write at an ancestor), it has no key (no successful evaluation, a decision that threw, an
   * inactive field), or `c` does not agree with its key (see `agree`).
   */
  private isStale(d: number, c: unknown[]): boolean {
    if (this.forcedAt[d] === this.revision) return true;
    const key = this.key[d];
    return key === undefined || !agree(c, key);
  }

  /**
   * MODEL 202-208, 228: evaluate `d` on `c` once it is stale. A derived field returns the value it holds afterwards:
   * f(c) when f returns a value, else its held source; held without evaluation under the load filter (391) or with
   * automatic writes off (341). A flag or gate returns its boolean.
   * @returns The raw result, or THREW when the expression threw (the field keeps its held value, MODEL 208).
   */
  private evaluate(d: number, c: unknown[]): unknown {
    const T = this.tmpl[d];
    const l = this.local[d];
    const leaf = this.kind[d] === LEAF;
    const held = leaf ? this.stored[this.slot[d]] : undefined;
    if (leaf && ((this.loading && this.initialHeld[d]) || this.manual)) return held;
    const reads = T.reads[l];
    const view = T.view;
    for (let i = 0; i < reads.length; i++) view[reads[i]] = c[i];
    try {
      const value = T.formula[l]!(view);
      if (!leaf) return !!value;
      return value === undefined ? held : value;
    } catch {
      if (this.instrument) this.instrument.throws++;
      return THREW;
    }
  }

  /**
   * MODEL 208, 220, 84: the one store step after `d` was evaluated stale on `c`. A normal return makes `c` its key and,
   * for a derived field, stores the raw value when it differs (marking the source). A throw keeps a derived field's
   * held value and key (208) and leaves a flag or gate without a reusable result (220).
   */
  private store(d: number, c: unknown[], raw: unknown) {
    if (raw === THREW) {
      if (this.kind[d] === LEAF || this.key[d] === undefined) return;
      if (this.journaling) this.journal.push(this.key, d, this.key[d]);
      this.key[d] = undefined;
      return;
    }
    if (this.journaling) this.journal.push(this.key, d, this.key[d]);
    this.key[d] = c;
    this.verify(d);
    if (this.kind[d] !== LEAF) return;
    const at = this.slot[d];
    if (!same(raw, this.stored[at])) this.setStored(at, raw);
  }

  /** MODEL 208, 220: record that `d`'s result is verified for its reads in this revision (journaled with the key). */
  private verify(d: number) {
    if (this.journaling) this.journal.push(this.verifiedAt, d, this.verifiedAt[d]);
    this.verifiedAt[d] = this.revision;
  }

  /**
   * MODEL 228: put every pending occurrence of the carried work list on this revision's work list: attached, and
   * reached later than it was last verified. The list is emptied; this settlement refills it.
   */
  private enqueuePending() {
    const list = this.pending.splice(0);
    const n = this.stored.length;
    for (const p of list) if (p < n && this.queuedAt[p] > this.verifiedAt[p] && this.attached(p)) this.enqueue(p);
  }

  /** Whether occurrence `id` belongs to the instance tree: each item root on its path is its array's member. */
  private attached(id: number): boolean {
    for (let r = this.inst[id][0]; this.parent[r] >= 0; r = this.inst[this.parent[r]][0])
      if (this.items[this.parent[r]]?.[this.pos[r]] !== r) return false;
    return true;
  }

  /**
   * Publish the decision `result` of a flag or gate `d` in the solved state: a flag's change is published at commit; a
   * gate's change relives the fields it gates at once (their layout follows the decision, MODEL Selection).
   * @returns Whether the decision changed.
   */
  private decide(d: number, result: boolean): boolean {
    if (result === this.solved[d]) return false;
    if (this.journaling) this.journal.push(this.solved, d, this.solved[d], this.changedAt, d, this.changedAt[d]);
    this.solved[d] = result;
    this.changedAt[d] = this.revision;
    if (this.kind[d] === FLAG) this.markChanged(d);
    else {
      const T = this.tmpl[d];
      const m = this.inst[d];
      for (const field of T.gated[this.local[d]]) this.relive(m[field]);
    }
    return true;
  }

  /**
   * MODEL 222: the members of the loop component of `d` and the key its run is deduplicated by: the members of a loop
   * inside one graph, or (X1-X3) a cross-array loop's derived members in G before the array, the items' Y in position
   * order, G after the array, with the containers produced between sweeps.
   */
  private componentOf(d: number): { at: number; ids: number[]; boxes: number[] } {
    const T = this.tmpl[d];
    const l = this.local[d];
    const m = this.inst[d];
    const x = T.xmember[l];
    if (x === null) {
      const ids = T.loops[T.loopOf[l]].map((y) => m[y]);
      return { at: ids[0], ids, boxes: [] };
    }
    const a = T === x.T ? this.parent[m[0]] : m[x.array];
    const gm = this.inst[a];
    const A = x.array;
    const ids: number[] = [];
    const boxes: number[] = [];
    for (const y of x.G) if (y < A && isRunMember(x.g.kind[y])) ids.push(gm[y]);
    for (const item of this.items[a]!) {
      const im = this.inst[item];
      for (const y of x.Y) (isRunMember(x.T.kind[y]) ? ids : boxes).push(im[y]);
    }
    for (const y of x.G) if (!isRunMember(x.g.kind[y])) boxes.push(gm[y]);
    else if (y > A) ids.push(gm[y]);
    return { at: a, ids, boxes };
  }

  /**
   * MODEL 222-224: run the loop component of `d` once per revision: propagation restricted to the component under the
   * loop budget. Derived members start at held and sweep in order, each seeing what its predecessors left, with the
   * one staleness test, evaluation and store step of propagation; containers produced inside the component (cross-array
   * loops) are rebuilt before a member reads them. A full unchanged sweep completes the run and stores every member
   * that its last sweep found stale (keys change only at the end, 208). The 65th charge exhausts the run.
   */
  private runLoop(d: number) {
    const { at: runKey, ids, boxes } = this.componentOf(d);
    const rev = this.revision;
    if (this.loopRunAt[runKey] === rev) return;
    this.loopRunAt[runKey] = rev;
    const before = ids.map((id) => this.solved[id]);
    const boxBefore = boxes.map((id) => this.solved[id]);
    const isBox = new Set<number>(boxes);
    const dirty = new Set<number>(boxes);
    const rebuild = () => {
      const list = [...dirty].sort((p, q) => this.depth[q] - this.depth[p]);
      for (const id of list) this.solved[id] = this.live[id] ? this.build(id) : undefined;
      dirty.clear();
    };
    const dirtyUp = (id: number) => {
      for (let up = this.parent[id]; up >= 0 && isBox.has(up) && !dirty.has(up); up = this.parent[up]) dirty.add(up);
    };
    for (const id of [...ids, ...boxes]) {
      if (this.journaling) this.journal.push(this.solved, id, this.solved[id], this.changedAt, id, this.changedAt[id]);
      if (this.kind[id] === LEAF && this.live[id]) this.solved[id] = this.readOf(id, this.stored[this.slot[id]]);
    }
    // MODEL 222: a run starts with its gates undecided and suppressed.
    for (const id of ids) if (this.kind[id] === GATE) this.decide(id, false);
    let complete = ids.map((id) => this.solved[id]);
    const charged: (unknown[] | undefined)[] = new Array(ids.length).fill(undefined);
    const counts = new Array<number>(ids.length).fill(0);
    const facts = new Array<unknown[] | undefined>(ids.length).fill(undefined);
    const stale = new Array<boolean>(ids.length).fill(false);
    const raws = new Array<unknown>(ids.length);
    let exhausted = false;
    for (;;) {
      let changed = false;
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        const gate = this.kind[id] === GATE;
        if (!gate && !this.live[id]) {
          facts[i] = undefined;
          continue;
        }
        if (dirty.size) {
          const reads = this.tmpl[id].reads[this.local[id]];
          const m = this.inst[id];
          for (let j = 0; j < reads.length; j++) if (dirty.has(m[reads[j]])) {
            rebuild();
            break;
          }
        }
        const c = this.consumed(id);
        if (!charge(charged, counts, i, c)) {
          exhausted = true;
          break;
        }
        facts[i] = c;
        stale[i] = this.isStale(id, c);
        if (gate) {
          // A kept decision is the one the run started from; a throw contributes nothing (MODEL 228).
          raws[i] = stale[i] ? this.evaluate(id, c) : before[i];
          if (this.decide(id, raws[i] === true)) changed = true;
          continue;
        }
        const held = this.stored[this.slot[id]];
        raws[i] = stale[i] ? this.evaluate(id, c) : held;
        const v = this.readOf(id, raws[i] === THREW ? held : raws[i]);
        if (!same(v, this.solved[id])) {
          this.solved[id] = v;
          dirtyUp(id);
          changed = true;
        }
      }
      if (exhausted) break;
      complete = ids.map((id) => this.solved[id]);
      if (!changed) break;
      if (this.instrument) this.instrument.repeats++;
    }
    if (exhausted) {
      // MODEL 224: restore the last complete sweep, block downstream (no reader is reached), name the members; a gate
      // member is named by its host (214).
      const paths = ids.filter((id) => this.kind[id] === GATE || this.live[id]).map((id) => this.pathOf(this.kind[id] === GATE ? this.inst[id][this.tmpl[id].owner[this.local[id]]] : id));
      for (let i = 0; i < ids.length; i++) {
        if (this.kind[ids[i]] === GATE) this.decide(ids[i], complete[i] === true);
        else if (!same(this.solved[ids[i]], complete[i])) (this.solved[ids[i]] = complete[i]), dirtyUp(ids[i]);
      }
      this.error = [...(this.error ?? []), ...paths];
    } else for (let i = 0; i < ids.length; i++) if (facts[i] !== undefined) {
      if (stale[i]) this.store(ids[i], facts[i]!, raws[i]);
      else this.verify(ids[i]);
    }
    // Members the run processes (gates, live derived fields) that it did not verify stay on the carried work list.
    for (const id of ids) if ((this.kind[id] === GATE || this.live[id]) && this.verifiedAt[id] !== rev) this.pending.push(id);
    for (const id of boxes) dirty.add(id);
    rebuild();
    for (let i = 0; i < boxes.length; i++) {
      const id = boxes[i];
      const out = this.solved[id];
      const was = boxBefore[i];
      if (out === undefined ? was === undefined : shallowSame(out, was)) {
        this.solved[id] = was;
        continue;
      }
      this.changedAt[id] = rev;
      if (this.instrument) this.instrument.producedChanges++;
      this.enqueueReaders(id);
      const up = this.parent[id];
      if (up >= 0 && this.tmpl[up].produced[this.local[up]]) this.enqueue(up);
    }
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (same(before[i], this.solved[id])) continue;
      if (this.kind[id] !== GATE) this.markChanged(id);
      if (!exhausted) this.enqueueReaders(id);
    }
  }

  /** The current data path of an occurrence: keys and item positions from the root. */
  pathOf(id: number): string {
    const parts: string[] = [];
    for (let at = id; this.parent[at] >= 0; at = this.parent[at]) {
      const up = this.parent[at];
      parts.push(this.kind[up] === ARRAY ? String(this.pos[at]) : this.tmpl[at].key[this.local[at]]);
    }
    return parts.length ? '/' + parts.reverse().join('/') : '';
  }

  /**
   * Solve, then the defaults reaction: one appeared, live, empty field with a default per step, in declaration
   * order, each step installed as a write and solved before the next is chosen (MODEL Defaults, one at a time).
   */
  private settle() {
    this.diagnostic = false;
    if (this.pending.length) this.enqueuePending();
    this.propagate();
    const firstFailed = this.error !== null;
    const firstMark = this.journal.length;
    const firstLength = this.stored.length;
    // MODEL 347: `Solve` evaluates no default and no handler; reactions follow only a successful first Solve.
    if (!firstFailed) {
      try {
        this.react();
      } catch (error) {
        if (!(error instanceof BudgetError)) throw error;
        this.error = [...(this.error ?? []), ...error.members];
      }
    }
    if (this.error !== null) this.selectCheckpoint(firstFailed, firstMark, firstLength);
    this.appeared.length = 0;
  }

  /**
   * MODEL 343-347, the one checkpoint of a budget error, for every budget: when the first Solve succeeded, the
   * committed state is that first solved state (the journal replayed back to its end: no default, no injection, memory
   * as of that Solve); when the first Solve failed, the caller's sources S0 + w stay stored and the memory stays M0
   * (every source and key change after the caller's install is undone), and the readings of the last complete sweep
   * stay for publication. The error is reported either way (`error`).
   * @param firstFailed - Whether the first Solve exhausted a loop.
   * @param firstMark - Journal length at the end of the first Solve.
   * @param firstLength - Occurrence count at the end of the first Solve.
   */
  private selectCheckpoint(firstFailed: boolean, firstMark: number, firstLength: number) {
    this.diagnostic = firstFailed;
    if (!firstFailed) return this.rollback(firstMark, firstLength);
    const j = this.journal;
    for (let i = j.length - 3; i >= this.installMark; i -= 3) {
      if (j[i] === SOURCE || j[i] === ASIDE) (j[i + 1] as () => void)();
      else if (j[i] === this.stored || j[i] === this.key || j[i] === this.verifiedAt) this.undoEntry(j[i] as unknown[], j[i + 1] as number, j[i + 2]);
    }
  }

  /** Operation scratch (MODEL 345): the selected checkpoint is the diagnostic readings of a failed first Solve. */
  private diagnostic = false;

  /** MODEL 345: a Solve after the first, inside the reactions: its loop exhaustion fails the settlement. */
  private solveAgain() {
    this.propagate();
    if (this.error !== null) throw new BudgetError([]);
  }

  /** Defaults one at a time and injection layers after the first Solve (MODEL Settlement). */
  private react() {
    const op = this.operation;
    const appeared = this.appeared;
    let cursor = 0;
    let sorted = 0;
    // Settle (MODEL line 321): defaults one at a time, then one injectTo layer; repeat while a layer writes.
    for (;;) {
    for (;;) {
      if (appeared.length > sorted) {
        const rest = appeared.slice(cursor).sort((a, b) => a - b);
        appeared.length = cursor;
        for (let i = 0; i < rest.length; i++) appeared.push(rest[i]);
        sorted = appeared.length;
      }
      while (cursor < appeared.length) {
        const id = appeared[cursor];
        if ((this.tmpl[id].groupDefault[this.local[id]] === null ? this.tmpl[id].defaults[this.local[id]] : this.defaultOf(id)) !== undefined && this.live[id] && this.markedAt[id] !== op &&
            this.appearedAt[id] === op && this.readOf(id, this.stored[this.slot[id]]) === undefined) break;
        cursor++;
      }
      if (this.graph.hasGate && this.graph.hasDefault) {
        cursor = appeared.length;
        sorted = cursor;
        this.waitingDefaults(op);
        break;
      }
      if (cursor === appeared.length) break;
      const pick = appeared[cursor++];
      if (this.journaling) this.journal.push(this.markedAt, pick, this.markedAt[pick]);
      this.markedAt[pick] = op;
      if (this.manual) continue;
      this.revision++;
      if (this.instrument && (this.tmpl[pick].groupDefault[this.local[pick]] !== null && this.defaultOf(pick) !== this.tmpl[pick].defaults[this.local[pick]])) this.instrument.groupDefaults++;
      this.installAt(pick, this.defaultOf(pick), false);
      if (this.loading && this.readOf(pick, this.stored[this.slot[pick]]) !== undefined) this.protectedSlots.add(this.slot[pick]);
      this.solveAgain();
    }
    if (this.ruleTouched.length === 0 || !this.injectLayer()) break;
    }
  }

  /** V5: the selected default of a field: its group's element while the group's active holds, else its own. */
  private defaultOf(id: number): unknown {
    const T = this.tmpl[id];
    const l = this.local[id];
    const gd = T.groupDefault[l];
    if (gd !== null && (gd[0] < 0 || this.solved[this.inst[id][gd[0]]] === true)) return gd[1];
    return T.defaults[l];
  }

  /**
   * W1-W4 (MODEL lines 245-253): defaults one at a time by the waiting relation. P = appeared, unmarked fields with
   * a default (live or not); a candidate is a live member of P with an empty place; p waits on q in P when q is
   * reached from p's liveness gates through reads (a container read reaches every descendant), formulas and the
   * liveness gates of everything reached; groups are strongly connected parts; a candidate is ready when no other
   * group reachable from its group holds a candidate; the first ready one by declaration order, then nested array
   * position, is marked, written and solved, and the relation is built again.
   */
  private waitingDefaults(op: number) {
    const appeared = this.appeared;
    const pending: number[] = [];
    const index = new Map<number, number>();
    let taken = 0;
    // W5: direct edges by occurrence, kept across fills; `inP` is the current P, rebuilt only when P grows.
    const inP = new Set<number>();
    const direct = new Map<number, number[]>();
    const into = new Map<number, Set<number>>();
    /** Members of P (other than `self`) first met from `start`, not traversing through them (W2, W5). */
    const reach = (start: number[], self: number): number[] => {
      const out: number[] = [];
      const seen = new Set<number>();
      const stack = start;
      const gatesOf = (o: number) => {
        for (let x = o; x >= 0; x = this.parent[x]) {
          const T = this.tmpl[x];
          const l = this.local[x];
          const m = this.inst[x];
          if (T.ownGate[l] >= 0) stack.push(m[T.ownGate[l]]);
          for (const b of T.branchGates[l] ?? []) stack.push(m[b]);
        }
      };
      while (stack.length) {
        const o = stack.pop()!;
        if (seen.has(o)) continue;
        seen.add(o);
        if (o !== self && inP.has(o)) {
          out.push(o);
          continue;
        }
        const T = this.tmpl[o];
        const l = this.local[o];
        const m = this.inst[o];
        const kind = this.kind[o];
        if (kind === OBJECT) for (const c of T.children[l]) stack.push(m[c]);
        else if (kind === ARRAY) for (const item of this.items[o]!) stack.push(item);
        if (T.formula[l]) for (const r of T.reads[l]) stack.push(m[r]);
        if (kind !== GATE && kind !== FLAG && kind !== CONTEXT) gatesOf(o);
      }
      return out;
    };
    const gateStart = (q: number, group: boolean): number[] => {
      const start: number[] = [];
      for (let x = q; x >= 0; x = this.parent[x]) {
        const T = this.tmpl[x];
        const l = this.local[x];
        if (T.ownGate[l] >= 0) start.push(this.inst[x][T.ownGate[l]]);
        for (const b of T.branchGates[l] ?? []) start.push(this.inst[x][b]);
      }
      const gd = this.tmpl[q].groupDefault[this.local[q]];
      if (group && gd !== null && gd[0] >= 0) start.push(this.inst[q][gd[0]]);
      return start;
    };
    const link = (p: number, qs: number[]) => {
      direct.set(p, qs);
      for (const q of qs) {
        let s = into.get(q);
        if (s === undefined) into.set(q, (s = new Set()));
        s.add(p);
      }
    };
    for (;;) {
      let grew = false;
      for (; taken < appeared.length; taken++) {
        const id = appeared[taken];
        const T0 = this.tmpl[id];
        if ((T0.defaults[this.local[id]] !== undefined || T0.groupDefault[this.local[id]] !== null) && !index.has(id)) index.set(id, pending.push(id) - 1), (grew = true);
      }
      const P = pending.filter((id) => this.markedAt[id] !== op && this.appearedAt[id] === op);
      if (grew) {
        inP.clear();
        for (const id of P) inP.add(id);
        direct.clear();
        into.clear();
        for (const p of P) link(p, reach(gateStart(p, true), p));
      }
      const at = new Map<number, number>();
      for (let i = 0; i < P.length; i++) at.set(P[i], i);
      const candidate = P.map((id) => this.live[id] && this.defaultOf(id) !== undefined && this.readOf(id, this.stored[this.slot[id]]) === undefined);
      if (!candidate.includes(true)) return;
      const edges: number[][] = P.map((p) => direct.get(p)!.map((q) => at.get(q)!));
      // Groups (Tarjan; a group completes after every group it reaches) and readiness.
      const n = P.length;
      const order = new Int32Array(n).fill(-1);
      const low = new Int32Array(n);
      const group = new Int32Array(n).fill(-1);
      const onStack = new Uint8Array(n);
      const stack: number[] = [];
      const hasCandidate: boolean[] = [];
      const reachesCandidate: boolean[] = [];
      let counter = 0;
      const strong = (v: number) => {
        order[v] = low[v] = counter++;
        stack.push(v);
        onStack[v] = 1;
        for (const w of edges[v]) {
          if (order[w] < 0) {
            strong(w);
            low[v] = Math.min(low[v], low[w]);
          } else if (onStack[w]) low[v] = Math.min(low[v], order[w]);
        }
        if (low[v] !== order[v]) return;
        const g = hasCandidate.length;
        const members: number[] = [];
        let w: number;
        do {
          w = stack.pop()!;
          onStack[w] = 0;
          group[w] = g;
          members.push(w);
        } while (w !== v);
        let has = false;
        let reaches = false;
        for (const x of members) {
          if (candidate[x]) has = true;
          for (const y of edges[x]) if (group[y] !== g && (hasCandidate[group[y]] || reachesCandidate[group[y]])) reaches = true;
        }
        hasCandidate.push(has);
        reachesCandidate.push(reaches);
      };
      for (let v = 0; v < n; v++) if (order[v] < 0) strong(v);
      let pick = -1;
      for (let v = 0; v < n; v++) {
        if (!candidate[v] || reachesCandidate[group[v]]) continue;
        if (pick < 0 || this.mergeOrder(P[v], P[pick]) < 0) pick = v;
      }
      if (pick < 0) unsupported('no ready default candidate');
      if (this.instrument) for (let v = 0; v < n; v++) if (candidate[v] && v !== pick && this.mergeOrder(P[v], P[pick]) < 0) this.instrument.waited++;
      const id = P[pick];
      if (this.journaling) this.journal.push(this.markedAt, id, this.markedAt[id]);
      this.markedAt[id] = op;
      // W5: q leaves P; every edge into q is replaced by the members first met through q.
      inP.delete(id);
      const through = reach(gateStart(id, false), id);
      for (const p of into.get(id) ?? []) {
        if (!inP.has(p)) continue;
        const next = direct.get(p)!.filter((q) => q !== id);
        for (const r of through) if (r !== p && !next.includes(r)) next.push(r);
        link(p, next);
      }
      into.delete(id);
      direct.delete(id);
      if (this.manual) continue;
      this.revision++;
      if (this.instrument && (this.tmpl[id].groupDefault[this.local[id]] !== null && this.defaultOf(id) !== this.tmpl[id].defaults[this.local[id]])) this.instrument.groupDefaults++;
      this.installAt(id, this.defaultOf(id), false);
      if (this.loading && this.readOf(id, this.stored[this.slot[id]]) !== undefined) this.protectedSlots.add(this.slot[id]);
      this.solveAgain();
    }
  }

  /** Record a rule field whose reading or attachment changed, once per layer. */
  private touch(id: number) {
    if (this.touchedAt[id] === this.layer) return;
    this.touchedAt[id] = this.layer;
    this.ruleTouched.push(id);
  }

  /**
   * One injectTo layer (MODEL lines 266-283): a rule on a live field fires when it was not attached in x_seen or
   * its reading differs; all handlers read the same x; their returns resolve against the firing field and apply
   * in merge order (declaration order, then position in the return) as one step whose equal writes are dropped
   * against the working value overlaid with the step's earlier writes. Returns whether a write was effective.
   */
  private injectLayer(): boolean {
    const touched = this.ruleTouched;
    if (touched.length === 0) return false;
    touched.sort((a, b) => this.mergeOrder(a, b));
    const firing: number[] = [];
    for (const id of touched) {
      if (this.live[id] && (!this.seenLive[id] || !same(this.seenValue[id], this.outAt(id)))) firing.push(id);
      if (this.journaling) this.journal.push(this.seenLive, id, this.seenLive[id], this.seenValue, id, this.seenValue[id]);
      this.seenLive[id] = this.live[id];
      this.seenValue[id] = this.outAt(id);
    }
    touched.length = 0;
    this.layer++;
    if (firing.length === 0 || this.manual) return false;
    // B1: a layer with a member whose next chain count exceeds 64 is refused before any invocation.
    const over = firing.filter((id) => (this.firedOp[id] === this.operation ? this.firedCount[id] : 0) + 1 > 64);
    if (over.length) throw new BudgetError(over.map((id) => this.pathOf(id)));
    const writes: unknown[] = [];
    for (const id of firing) {
      if (this.firedOp[id] !== this.operation) {
        if (this.journaling) this.journal.push(this.firedOp, id, this.firedOp[id]);
        this.firedOp[id] = this.operation;
        this.firedCount[id] = 0;
      }
      if (this.journaling) this.journal.push(this.firedCount, id, this.firedCount[id]);
      ++this.firedCount[id];
      let out: unknown;
      try {
        out = this.tmpl[id].inject[this.local[id]]!(this.outAt(id), { dataPath: this.pathOf(id) });
      } catch {
        if (this.instrument) this.instrument.throws++;
        continue;
      }
      if (out === null || out === undefined) continue;
      const entries: unknown[] = [];
      let refused = false;
      for (const [address, value] of Object.entries(out as Record<string, unknown>)) {
        if (value === undefined) continue;
        const target = this.resolveTarget(id, address);
        if (target < 0) {
          refused = true;
          break;
        }
        entries.push(target, value);
      }
      if (refused) unsupported(`injectTo target missing from ${this.pathOf(id)}`);
      for (const e of entries) writes.push(e);
    }
    this.revision++;
    const written = new Map<number, unknown>();
    let effective = false;
    for (let i = 0; i < writes.length; i += 2) {
      const target = writes[i] as number;
      const value = writes[i + 1];
      // During a load an injection fills only unprotected places (MODEL line 393).
      if (this.loading && this.protectedSlots.has(this.slot[target])) continue;
      const working = written.has(target) ? written.get(target) : this.workingValue(target);
      if (deepSame(value, working) && !this.misfit(target)) continue;
      written.set(target, value);
      this.installAt(target, value, this.kind[target] !== LEAF);
      if (this.instrument) this.instrument.injected++;
      effective = true;
    }
    if (!effective) return false;
    this.propagate();
    return true;
  }

  /** I3: declaration order (preorder: enclosing array places, then template ids), then nested item positions. */
  private mergeOrder(a: number, b: number): number {
    if (this.tmpl[a] === this.graph && this.tmpl[b] === this.graph) return a - b;
    const key = (x: number) => {
      const decl: number[] = [];
      const pos: number[] = [];
      for (let at = x; ; ) {
        decl.push(this.local[at]);
        const item = this.inst[at][0];
        const array = this.parent[item];
        if (array < 0) break;
        pos.push(this.pos[item]);
        at = array;
      }
      return [decl.reverse(), pos.reverse()];
    };
    const [da, pa] = key(a);
    const [db, pb] = key(b);
    for (const [u, v] of [[da, db], [pa, pb]]) {
      for (let i = 0; i < Math.min(u.length, v.length); i++) if (u[i] !== v[i]) return u[i] - v[i];
      if (u.length !== v.length) return u.length - v.length;
    }
    return 0;
  }

  /** A returned address relative to the firing field (MODEL line 268): '..' stops at the root; a declared field. */
  private resolveTarget(from: number, address: string): number {
    const segments = address.startsWith('/') ? [] : this.pathOf(from).split('/').slice(1);
    for (const raw of address.split('/')) {
      if (raw === '' || raw === '.') continue;
      if (raw === '..') segments.pop();
      else segments.push(raw.replace(/~1/g, '/').replace(/~0/g, '~'));
    }
    let id = 0;
    for (const segment of segments) {
      const kind = this.kind[id];
      if (kind === OBJECT) {
        const list = this.tmpl[id].childByKey[this.local[id]]!.get(segment);
        if (list === undefined) return -1;
        const m = this.inst[id];
        let next = m[list[0]];
        for (const c of list) if (this.live[m[c]]) next = m[c];
        id = next;
      } else if (kind === ARRAY) {
        const next = this.items[id]![Number(segment)];
        if (next === undefined || String(Number(segment)) !== segment) unsupported(`injectTo into a missing position ${address}`);
        id = next;
      } else return -1;
    }
    return id;
  }

  /** The working value at a field's path (K7): an empty container omitted from its parent object reads ⊥. */
  private workingValue(id: number): unknown {
    return this.outAt(id);
  }

  /** The value at a field's path in the form's output (T5, MODEL line 162): what expressions and handlers read. */
  outAt(id: number): unknown {
    return this.viewOf(id, this.solved[id]);
  }

  /** A local reading as seen at the field's path in the output (T5): omitted under an object, null placeholder for ''. */
  private viewOf(id: number, v: unknown): unknown {
    const up = this.parent[id];
    if (up < 0 || v === undefined) return v;
    const kind = this.kind[up];
    if (kind === OBJECT) return isEmptyOutput(v) ? undefined : v;
    if (kind === ARRAY) return v === '' ? null : v;
    return v;
  }

  /** The accepted reading of a source at a value field (T3). */
  private readOf(id: number, v: unknown): unknown {
    return readAs(this.tmpl[id].accept[this.local[id]], v);
  }

  /** Rebuild the live ancestors of changed occurrences deepest first, keep equal outputs, notify changed nodes. */
  private commit() {
    // D-b: the instances this operation retired are freed now that it commits.
    const retired = this.retiredNow;
    for (let i = 0; i < retired.length; i++) {
      let free = this.freeRanges.get(retired[i][0]);
      if (free === undefined) this.freeRanges.set(retired[i][0], (free = []));
      free.push(retired[i][1]);
    }
    retired.length = 0;
    if (this.asides.length) this.resolveAsides();
    this.commitRules();
    this.lastNotify = EMPTY_LIST as readonly number[];
    const changed = this.changed;
    if (!changed.length) return;
    const op = this.operation;
    const buckets = this.buckets;
    const count = changed.length;
    // The direct children of each rebuilt container that changed or were rebuilt: what its one-pass patch reads.
    const kids = this.commitKids;
    for (let i = 0; i < count; i++) {
      const id = changed[i];
      let up = this.kind[id] === OBJECT || this.kind[id] === ARRAY ? id : this.parent[id];
      if (up !== id && up >= 0) (kids.get(up) ?? kids.set(up, []).get(up)!).push(id);
      while (up >= 0 && this.builtAt[up] !== op) {
        this.builtAt[up] = op;
        (buckets[this.depth[up]] ??= []).push(up);
        const above = this.parent[up];
        if (above >= 0) (kids.get(above) ?? kids.set(above, []).get(above)!).push(up);
        up = above;
      }
    }
    const notify: number[] = [];
    for (let i = 0; i < count; i++) {
      const id = changed[i];
      if (this.kind[id] === OBJECT || this.kind[id] === ARRAY) continue;
      if (this.kind[id] === FLAG) notify.push(id);
      else if (!same(this.published[id], this.solved[id])) {
        // E4: a value re-copied with equal content keeps its published object and notifies nobody.
        const v = this.solved[id];
        if (v !== null && typeof v === 'object' && deepSame(this.published[id], v)) this.solved[id] = this.published[id];
        else notify.push(id);
      }
    }
    for (let d = buckets.length - 1; d >= 0; d--) {
      const bucket = buckets[d];
      if (bucket === undefined) continue;
      for (let i = 0; i < bucket.length; i++) {
        const id = bucket[i];
        if (this.live[id]) {
          const list = kids.get(id);
          const patched = this.kind[id] === OBJECT && !this.tmpl[id].produced[this.local[id]] && list !== undefined ? this.patch(id, this.solved[id], list) : undefined;
          if (patched !== undefined) this.solved[id] = patched;
          else {
            const out = this.build(id);
            if (!shallowSame(out, this.solved[id])) this.solved[id] = out;
          }
          // C4: a produced container whose output equals its published one keeps the published object.
          if (this.tmpl[id].produced[this.local[id]] && this.solved[id] !== this.published[id] && shallowSame(this.solved[id], this.published[id])) this.solved[id] = this.published[id];
        }
        if (this.published[id] !== this.solved[id]) notify.push(id);
      }
      bucket.length = 0;
    }
    kids.clear();
    this.lastNotify = notify;
    for (let i = 0; i < notify.length; i++) {
      const id = notify[i];
      const flag = this.kind[id] === FLAG;
      // E1: inside a batch each member publishes; listeners wait for the outermost end.
      if (this.batchDepth > 0 && !this.batchBefore.has(id)) this.batchBefore.set(id, this.published[id]);
      if (!flag) this.published[id] = this.solved[id];
      if (this.batchDepth > 0) continue;
      const list = this.listeners[flag ? this.inst[id][this.tmpl[id].owner[this.local[id]]] : id];
      if (list) for (let j = 0; j < list.length; j++) list[j]();
    }
    // V8: a group whose liveness changed, or one of whose members published a change, publishes its tuple.
    let groups: number[] | null = null;
    for (let i = 0; i < count; i++) if (this.kind[changed[i]] === VIRTUAL) (groups ??= []).push(changed[i]);
    for (let i = 0; i < notify.length; i++) {
      const id = notify[i];
      const mg = this.tmpl[id].memberGroups[this.local[id]];
      if (mg !== undefined) for (let k = 0; k < mg.length; k++) (groups ??= []).push(this.inst[id][mg[k]]);
    }
    if (groups !== null) for (const v of new Set(groups)) {
      const tuple = this.live[v] ? this.groupValue(v) : undefined;
      if (deepSame(tuple, this.published[v])) continue;
      this.published[v] = tuple;
      if (this.batchDepth > 0) continue;
      const list = this.listeners[v];
      if (list) for (let j = 0; j < list.length; j++) list[j]();
    }
  }

  /** E1: a batch is the fold of its members; one delivery compares the published endpoints. */
  batch(run: () => void) {
    this.batchDepth++;
    try {
      run();
    } finally {
      if (--this.batchDepth === 0) {
        const before = [...this.batchBefore];
        this.batchBefore.clear();
        for (const [id, value] of before) {
          const flag = this.kind[id] === FLAG;
          if (!flag && deepSame(value, this.published[id])) continue;
          const list = this.listeners[flag ? this.inst[id][this.tmpl[id].owner[this.local[id]]] : id];
          if (list) for (let j = 0; j < list.length; j++) list[j]();
        }
      }
    }
  }

  /** The original portion of an occurrence's slot (MODEL line 411): from its nearest item root, else the load data. */
  private originalOf(id: number): unknown {
    const keys: string[] = [];
    let at = id;
    while (this.parent[at] >= 0 && this.kind[this.parent[at]] !== ARRAY) {
      keys.push(this.tmpl[at].key[this.local[at]]);
      at = this.parent[at];
    }
    let base = this.parent[at] < 0 ? this.loadData : this.original[at];
    for (let k = keys.length - 1; k >= 0; k--) base = isRecord(base) ? base[keys[k]] : undefined;
    return base;
  }

  /** V3: a group write is its ordered member writes as one step; a value of another shape is refused. */
  private writeGroup(id: number, value: unknown, manual: boolean) {
    const names = this.tmpl[id].members[this.local[id]]!;
    if (value !== undefined && !(Array.isArray(value) && value.length === names.length)) {
      return;
    }
    const up = this.parent[id];
    const T = this.tmpl[up];
    const m = this.inst[up];
    const writes: [number, unknown][] = [];
    for (let i = 0; i < names.length; i++) {
      let target = this.liveChild(up, names[i]);
      if (target < 0) target = m[T.childByKey[this.local[up]]!.get(names[i])![0]];
      const v = value === undefined ? undefined : (value as unknown[])[i];
      if (deepSame(v, this.outAt(target)) && !this.misfit(target)) continue;
      writes.push([target, v]);
    }
    this.runWrites(writes, manual);
  }

  /**
   * R2 (MODEL 278, 274): a merge at `id` writes the keys the patch names only. A patch that is not a plain object
   * replaces the value; otherwise each named key overlays its declared child field by the same rule (recursing into an
   * object field, writing a value field; `undefined` removes the key). The writes form one step in key order, each
   * dropped when equal to the working value and not misfit (MODEL 276). A named key without a declared field (data
   * with no field reading) is not implemented here and throws "unsupported".
   */
  merge(id: number, patch: unknown, manual = false) {
    const copied = this.copyAt(id, patch, [], true);
    this.refusedInput = copied === CYCLIC;
    if (this.refusedInput) return;
    patch = copied;
    if (!isRecord(patch) || this.kind[id] !== OBJECT) return this.write(id, isRecord(patch) ? withoutUndefined(patch) : patch, manual);
    const writes: [number, unknown, string?][] = [];
    const walk = (at: number, part: Record<string, unknown>) => {
      const T = this.tmpl[at];
      const m = this.inst[at];
      for (const key of Object.keys(part)) {
        const ids = T.childByKey[this.local[at]]?.get(key);
        if (!ids) {
          // MODEL 278: where the patch reaches data with no field reading, overlay the stored portion (X1 extras).
          const stored = this.stored[this.slot[at]];
          const before = isRecord(stored) ? stored[key] : undefined;
          if (deepSame(part[key], before)) continue;
          writes.push([at, part[key], key]);
          continue;
        }
        let child = this.liveChild(at, key);
        if (child < 0) child = m[ids![0]];
        const v = part[key];
        if (isRecord(v) && this.kind[child] === OBJECT) walk(child, v);
        else {
          const value = isRecord(v) ? withoutUndefined(v) : v;
          if (deepSame(value, this.outAt(child)) && !this.misfit(child)) continue;
          writes.push([child, value]);
        }
      }
    };
    walk(id, patch);
    this.runWrites(writes, manual);
  }

  /** One step of ordered writes (V3 group writes, R2 merges): nothing when every write was dropped. */
  private runWrites(writes: [number, unknown, string?][], manual: boolean) {
    if (writes.length === 0) return;
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    this.manual = manual;
    for (const [target, v, extraKey] of writes) {
      if (extraKey === undefined) { this.installAt(target, v, this.kind[target] !== LEAF); continue; }
      // R2 (MODEL 278, X1): overlay one undeclared key of the object's stored source; `undefined` removes it.
      this.createContainers(target);
      const at = this.slot[target];
      const next: Record<string, unknown> = isRecord(this.stored[at]) ? { ...(this.stored[at] as Record<string, unknown>) } : {};
      if (v === undefined) delete next[extraKey];
      else next[extraKey] = copyValue(v);
      this.setStored(at, next);
      if (this.live[target]) this.markChanged(target);
    }
    this.installMark = this.journal.length;
    this.settle();
    this.commit();
    this.manual = false;
    this.journaling = false;
  }

  /** E3: one operation: load the target's original into its scope; every live field there appears. */
  resetSubtree(id: number) {
    if (!this.live[id]) return;
    const scope: number[] = [];
    // Probe 6c A4: the scope is collected after the load, so it holds the items the original data recreated.
    const collect = (x: number) => {
      scope.push(x);
      if (this.kind[x] === ARRAY) {
        if (this.tmpl[x].template[this.local[x]] !== null) for (const item of this.items[x]!) collect(item);
        return;
      }
      if (this.kind[x] !== OBJECT) return;
      const m = this.inst[x];
      for (const c of this.tmpl[x].children[this.local[x]]) collect(m[c]);
    };
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    this.loading = true;
    const op = this.operation;
    this.createContainers(id);
    this.installInitial(id, this.originalOf(id));
    this.reliveItems(id);
    collect(id);
    this.installMark = this.journal.length;
    for (const x of scope) {
      if (!this.live[x]) continue;
      const T = this.tmpl[x];
      const l = this.local[x];
      // A recreated item already appeared in reliveItems.
      if (this.appearedAt[x] !== op) {
        this.appearedAt[x] = op;
        this.appeared.push(x);
      }
      if (T.inject[l] !== null) {
        this.seenLive[x] = false;
        this.touch(x);
      }
      if (this.kind[x] !== LEAF) {
        this.markChanged(x);
        continue;
      }
      if (T.formula[l]) {
        this.initialHeld[x] = this.readOf(x, this.stored[this.slot[x]]) !== undefined;
        this.forcedAt[x] = this.revision;
        this.enqueue(x);
      } else this.setLeaf(x, this.readOf(x, this.stored[this.slot[x]]));
    }
    this.settle();
    this.commit();
    for (const x of scope) this.initialHeld[x] = false;
    this.loading = false;
    this.protectedSlots.clear();
    this.journaling = false;
  }

  /**
   * Probe 6d (MODEL 409 "A public form reset is a load of the data its caller supplies"; 404 "The original remains the
   * supplied load data"; 411 a subtree reset at the root path loads the root slot's original): the supplied data
   * becomes the load data and the root scope loads it in one operation, as E3 does. A budget error selects its
   * checkpoint (MODEL 345); the supplied data stays the load data either way (MODEL 404).
   */
  load(value: unknown, manual = false) {
    this.loadData = copyValue(value);
    // MODEL "Automatic writes off": the load's own override holds formulas, defaults and injections (E2, as a write).
    this.manual = manual;
    try {
      this.resetSubtree(0);
    } finally {
      this.manual = false;
    }
  }

  /** One operation: install, settle, rebuild changed ancestors, publish. An equal whole write is dropped. */
  /**
   * R4 (MODEL 63, 65, 278): copy on entry at field `id`: like copyOnEntry, and at an object field its declared own keys
   * are recognized even when non-enumerable (unknown keys only when enumerable); each key is read once.
   */
  private copyAt(id: number, v: unknown, path: object[], keepUndefined = false): unknown {
    if (this.kind[id] !== OBJECT || !isRecord(v)) return copyOnEntry(v, path);
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) return v;
    if (path.includes(v)) return CYCLIC;
    path.push(v);
    const T = this.tmpl[id];
    const named = T.childByKey[this.local[id]]!;
    // Probe 6c A10 (MODEL 278 recognizes declared own keys even when non-enumerable; the order of reads is not stated,
    // batchTypedRead.test.ts asserts it): declared own keys are read first in declaration order, then the enumerable
    // unknown keys in their own order. The model needs that sentence.
    const keys: string[] = [];
    for (const name of named.keys()) if (Object.prototype.hasOwnProperty.call(v, name)) keys.push(name);
    for (const k of Object.keys(v)) if (!named.has(k)) keys.push(k);
    const copy: Record<string, unknown> = {};
    for (const k of keys) {
      const read = (v as any)[k];
      // Probe 6d (MODEL 278: a merge "removes a key supplied as `undefined`"): a merge's copy keeps such a key, so the
      // merge addresses it; a whole input's copy drops it (an absent key).
      if (read === undefined) {
        if (keepUndefined) copy[k] = undefined;
        continue;
      }
      const ids = named.get(k);
      const item = ids ? this.copyAt(this.inst[id][ids[0]], read, path, keepUndefined) : copyOnEntry(read, path);
      if (item === CYCLIC) return CYCLIC;
      copy[k] = item;
    }
    path.pop();
    return copy;
  }

  /** Probe 6 R1 (MODEL 65): set when the last write's input held a container that is its own ancestor and was refused. */
  refusedInput = false;

  write(id: number, value: unknown, manual = false) {
    // R1 (MODEL 65): the copy on entry refuses the entire addressed input when it meets a container that is its own
    // ancestor along recognized edges (arrays, plain objects); a refused write keeps its prior sources (no operation).
    // R4 (MODEL 63, 65): the input is copied once on entry (each own key read once); the copy is what the write uses.
    const copied = this.copyAt(id, value, []);
    this.refusedInput = copied === CYCLIC;
    if (this.refusedInput) return;
    value = copied;
    if (this.kind[id] === VIRTUAL) return this.writeGroup(id, value, manual);
    const whole = this.kind[id] !== LEAF;
    // A write structurally equal to the working value at a target that is not misfit is dropped, and a step whose
    // writes were all dropped opens no further step (MODEL lines 276 and 283).
    this.error = null;
    // The working value is the value at the path in the form's output: an empty container that `omitEmpty`
    // omits from its parent object reads ⊥ there (MODEL lines 140 and 274).
    if (deepSame(value, this.outAt(id)) && !this.misfit(id)) return;
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    this.manual = manual;
    // H3 = C5: a child write creates its object ancestors' containers (installAt's createContainers).
    this.installAt(id, value, whole);
    this.installMark = this.journal.length;
    this.settle();
    this.commit();
    this.manual = false;
    this.journaling = false;
  }

  /** E1, B1: replay the journal back to `mark` and drop the occurrences created after `length` (D-a). */
  private rollback(mark: number, length: number) {
    const j = this.journal;
    for (let i = j.length - 3; i >= mark; i -= 3) {
      if (j[i] === UNDO || j[i] === SOURCE || j[i] === ASIDE) (j[i + 1] as () => void)();
      else this.undoEntry(j[i] as unknown[], j[i + 1] as number, j[i + 2]);
    }
    j.length = mark;
    const w = length;
    if (this.changed.length) {
      const keep = this.changed.filter((id) => id < w);
      this.changed.length = 0;
      for (const id of keep) this.changed.push(id);
    }
    for (const column of [this.holderOp, this.holderEntry, this.gen, this.pos, this.tmpl, this.local, this.inst, this.rank, this.parent, this.depth, this.kind, this.slot, this.holder, this.stored, this.solved, this.published, this.live, this.changedAt, this.queuedAt, this.builtAt, this.listedAt, this.forcedAt, this.appearedAt, this.markedAt, this.initialHeld, this.original, this.nodes, this.listeners, this.items, this.extReaders, this.key, this.verifiedAt, this.loopRunAt, this.seenValue, this.seenLive, this.touchedAt, this.firedCount, this.firedOp, this.flipOp, this.wasLive, this.inLAt, this.extrasSrc, this.extrasList, this.sourceAt]) if (column.length > w) column.length = w;
    this.heap.length = 0;
    this.appeared.length = 0;
    this.ruleTouched.length = 0;
    this.solveFlips.length = 0;
  }

  /** Replay one journal entry; an undone verification returns its occurrence to the carried work list (MODEL 228). */
  private undoEntry(column: unknown[], at: number, value: unknown) {
    column[at] = value;
    if (column === this.verifiedAt) this.pending.push(at);
  }

  /** Misfit (MODEL line 128): live, a stored source is present and the field's kind does not accept it. */
  misfit(id: number): boolean {
    const v = this.stored[this.slot[id]];
    if (!this.live[id] || v === undefined) return false;
    const kind = this.kind[id];
    if (kind !== LEAF) return kind === OBJECT ? !isRecord(v) : !Array.isArray(v);
    const mask = this.tmpl[id].accept[this.local[id]];
    // An empty item (MODEL line 144): null at an array position whose item kinds exclude null and containers.
    if (v === null && this.parent[id] >= 0 && this.kind[this.parent[id]] === ARRAY && (mask & (K_NULL | K_OBJECT | K_ARRAY)) === 0) return false;
    return this.readOf(id, v) === undefined;
  }

  /** One operation: install the changed context keys some expression reads, then settle as a write. */
  setContext(context: Readonly<Record<string, unknown>>, manual = false) {
    // Probe 6d (MODEL 335: "An input is a write, a change of the form context, or an updater"; P5-K compares a context
    // value structurally): a context equal at every context slot is no input, so no operation runs and nothing is
    // evaluated (a declaration that threw keeps its report from the operation that ran it).
    if (this.graph.contextSlots.every(([name, slot]) => deepSame(this.solved[slot], context[name]))) return;
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    const rev = this.revision;
    const slots = this.graph.contextSlots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i][1];
      const value = context[slots[i][0]];
      // P5-K (MODEL 63, 203): a context value compares structurally, so an equal new context object changes nothing.
      if (deepSame(this.solved[slot], value)) continue;
      if (this.journaling) this.journal.push(this.stored, slot, this.stored[slot], this.solved, slot, this.solved[slot], this.changedAt, slot, this.changedAt[slot]);
      this.stored[slot] = this.solved[slot] = value;
      this.changedAt[slot] = rev;
      this.enqueueReaders(slot);
    }
    this.installMark = this.journal.length;
    // Probe 6d (MODEL "Automatic writes off": each input uses its own override or the form default): a context input
    // with automatic writes off holds formulas, defaults and injections, as a write does (E2).
    this.manual = manual;
    this.settle();
    this.commit();
    this.manual = false;
    this.journaling = false;
  }

  /** One operation (R4): a fresh item instance enters the list at `index`; the other items keep theirs. */
  insert(array: number, index: number, value: unknown): ProbeNode | null {
    this.verbRefusal = null;
    if (this.kind[array] !== ARRAY) {
      this.nonBranchVerb(array, 'insert', (list) => (index >= 0 && index <= list.length ? [...list.slice(0, index), value, ...list.slice(index)] : null));
      return null;
    }
    if (this.tmpl[array].template[this.local[array]] === null) {
      this.editBare(array, index, true, value);
      return null;
    }
    const list = this.items[array]!;
    if (!(index >= 0 && index <= list.length)) unsupported(`insert index ${index}`);
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    if (this.journaling) this.journal.push(this.items, array, list.slice());
    const id = this.createItem(array, value, value, index);
    // Probe 6c A7 (MODEL 84: every install that sets a slot's own source, an array verb included, "replaces that one
    // thing and leaves no envelope of another kind"): a list edit at an array whose own source is not an array
    // installs an array own source (its positions live in the item slots).
    if (!Array.isArray(this.stored[this.slot[array]])) this.setStored(this.slot[array], []);
    list.splice(index, 0, id);
    // D-c: renumber the items from the edit point (journaled for abort).
    for (let k = index; k < list.length; k++) {
      if (this.journaling) this.journal.push(this.pos, list[k], this.pos[list[k]]);
      this.pos[list[k]] = k;
    }
    this.markChanged(array);
    this.installMark = this.journal.length;
    this.relive(id);
    this.shiftTemplates(array, index + 1);
    this.settle();
    this.commit();
    this.journaling = false;
    return this.node(id);
  }

  /** X5: the extent of an array: its items, or a bare array's source positions. */
  extentOf(array: number): number {
    if (this.tmpl[array].template[this.local[array]] !== null) return this.items[array]!.length;
    const v = this.stored[this.slot[array]];
    return Array.isArray(v) ? v.length : 0;
  }

  /** X5: one list edit (insert or remove at `index`) of a bare array's source positions, as an operation. */
  private editBare(array: number, index: number, inserting: boolean, value: unknown) {
    const at = this.slot[array];
    const raw = Array.isArray(this.stored[at]) ? (this.stored[at] as unknown[]).slice() : [];
    if (!(index >= 0 && index <= raw.length - (inserting ? 0 : 1))) unsupported(`bare array edit index ${index}`);
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    if (inserting) raw.splice(index, 0, copyValue(value));
    else raw.splice(index, 1);
    this.setStored(at, raw);
    this.markChanged(array);
    this.installMark = this.journal.length;
    this.settle();
    this.commit();
    this.journaling = false;
  }

  /** One operation (R4): the item instance at `index` ends with everything it owns. */
  remove(array: number, index: number) {
    this.verbRefusal = null;
    if (this.kind[array] !== ARRAY) return this.nonBranchVerb(array, 'remove', (list) => (index >= 0 && index < list.length ? list.filter((_, k) => k !== index) : null));
    if (this.tmpl[array].template[this.local[array]] === null) return this.editBare(array, index, false, undefined);
    const list = this.items[array]!;
    if (!(index >= 0 && index < list.length)) unsupported(`remove index ${index}`);
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    if (this.journaling) this.journal.push(this.items, array, list.slice());
    this.checkPrefix(array, list.length - 1);
    this.retire(list.splice(index, 1)[0]);
    for (let k = index; k < list.length; k++) {
      if (this.journaling) this.journal.push(this.pos, list[k], this.pos[list[k]]);
      this.pos[list[k]] = k;
    }
    this.markChanged(array);
    this.installMark = this.journal.length;
    this.shiftTemplates(array, index);
    this.settle();
    this.commit();
    this.journaling = false;
  }

  /** Probe 6c A2 (MODEL 86): the refusal code of the last array verb (ARRAY_METHOD_ON_NON_ARRAY), else null. */
  verbRefusal: string | null = null;

  /**
   * Probe 6c A8 (MODEL 144: a `null` source at an array index whose selected item kinds exclude `null`, `object` and
   * `array` is an empty item; MODEL 140: its output is the `null` placeholder): an install of no value at such a leaf
   * item root installs the empty item's `null` source. The model does not say which installs create it; the repository's
   * tests assert it for an item added without a value and an item cleared with `undefined` (emptyLeafSources.test.ts,
   * exitPolicies.test.ts): the model needs that sentence.
   */
  private emptyItem(id: number, value: unknown): unknown {
    if (value !== undefined) return value;
    const up = this.parent[id];
    if (up < 0 || this.kind[up] !== ARRAY || this.kind[id] !== LEAF) return value;
    return (this.tmpl[id].accept[this.local[id]] & (K_NULL | K_OBJECT | K_ARRAY)) === 0 ? null : value;
  }

  /** Probe 6c: the extent an array verb sees: a branch array's, else a terminal field's list reading (absent = empty). */
  verbExtent(id: number): number {
    if (this.kind[id] === ARRAY) return this.extentOf(id);
    if (this.kind[id] !== LEAF) return 0;
    const reading = this.readOf(id, this.stored[this.slot[id]]);
    return Array.isArray(reading) ? reading.length : 0;
  }

  /**
   * Probe 6c A1 (MODEL 86: "A `clear()` at zero extent keeps the value"; an item slot ends "when a live array is
   * cleared"): at a branch array, a clear with items is one operation installing the empty list as the array's own
   * source (every item leaves with what it owns); at zero extent nothing happens. Elsewhere the A2/A3 rule applies.
   */
  clear(id: number) {
    this.verbRefusal = null;
    if (this.kind[id] !== ARRAY) return this.nonBranchVerb(id, 'clear', (list) => (list.length ? [] : undefined));
    if (this.extentOf(id) === 0) return;
    this.write(id, []);
  }

  /**
   * Probe 6c A2, A3 (MODEL 86: "A caller's array verb at a live field whose selected kinds exclude `array` is refused
   * with ARRAY_METHOD_ON_NON_ARRAY and leaves the form unchanged. A terminal field accepts array membership verbs only
   * when its selected kinds include `array` and exclude `object`"; MODEL 40: "A terminal array membership verb writes its
   * whole value and leaves the slot's original data intact"): the whole value is the field's list reading (an absent or
   * rejected source reads absent: the empty list) with the edit applied, written as a caller's whole write. `edit`
   * returns null for an index outside the extent (unsupported, as at a branch array) and undefined to keep the value.
   */
  private nonBranchVerb(id: number, what: string, edit: (list: unknown[]) => unknown[] | null | undefined): void {
    if (!this.live[id]) unsupported(`${what} at a field that is not live`);
    const kind = this.kind[id];
    const mask = kind === LEAF ? this.tmpl[id].accept[this.local[id]] : kind === OBJECT ? K_OBJECT : -1;
    if (mask === -1) unsupported(`${what} at a virtual group`);
    if ((mask & K_ARRAY) === 0) {
      this.verbRefusal = 'ARRAY_METHOD_ON_NON_ARRAY';
      return;
    }
    if ((mask & K_OBJECT) !== 0) unsupported(`${what} at a terminal field whose kinds include object`);
    const reading = this.readOf(id, this.stored[this.slot[id]]);
    const next = edit(Array.isArray(reading) ? reading.slice() : []);
    if (next === null) unsupported(`${what} index outside the extent`);
    if (next === undefined) return;
    this.write(id, next);
  }

  /**
   * Probe 6c A4: the items the scoped load created take their liveness (each array in the scope, outermost first),
   * including items created inside an item that kept its identity (item 5: alignment keeps live items).
   */
  private reliveItems(id: number) {
    const kind = this.kind[id];
    if (kind === ARRAY) {
      if (this.tmpl[id].template[this.local[id]] === null) return;
      for (const item of this.items[id]!) {
        this.relive(item);
        this.reliveItems(item);
      }
      return;
    }
    if (kind !== OBJECT) return;
    const m = this.inst[id];
    for (const c of this.tmpl[id].children[this.local[id]]) this.reliveItems(m[c]);
  }
}

/** Journal marker of an entry that restores by calling a function (E1). */
const UNDO = {};
/** Journal marker of `markSource`'s undo: a source change (MODEL 345 undoes these for a failed first Solve). */
const SOURCE = {};
/** Journal marker of a set-aside record's undo (MODEL 84): replayed with the source changes of the Solve that made it. */
const ASIDE = {};

/** A kept subtree set aside at address slot `at` by the admission of `entering` (see `Form.asides`). */
interface Aside {
  at: number;
  entering: number;
  entry: number;
  saved: unknown[];
}

/**
 * MODEL 343-347: thrown inside the reactions when a budget is exceeded after the first Solve (a later Solve's loop, or
 * an injection layer over the chain limit); carries the members not already named in `Form.error`.
 */
class BudgetError extends Error {
  constructor(readonly members: string[]) {
    super('budget exceeded');
  }
}

/**
 * MODEL 202, 220, 222, 224: the one agreement of consumed facts, for every kind of occurrence: element-wise equal
 * content (`deepSame`: containers by keys, leaves by `same`).
 * @param a - Facts read now.
 * @param b - A kept key or a latest charged tuple.
 */
function agree(a: unknown[], b: unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!deepSame(a[i], b[i])) return false;
  return true;
}

/**
 * MODEL 224: charge loop member `i` for the facts `c`: its first tuple in the run and each tuple that does not agree
 * with its latest charged tuple. A restart keeps the counts and the latest charged tuples.
 * @returns False when this is the member's 65th charge (the run exhausts); the arrays are updated otherwise.
 */
function charge(charged: (unknown[] | undefined)[], counts: number[], i: number, c: unknown[]): boolean {
  if (charged[i] !== undefined && agree(c, charged[i]!)) return true;
  if (++counts[i] > 64) return false;
  charged[i] = c;
  return true;
}

/** MODEL 222: the occurrences a loop run evaluates as members (derived fields and gates); containers are produced. */
function isRunMember(kind: number): boolean {
  return kind === LEAF || kind === GATE;
}

/** MODEL 228: the result of an evaluation that threw (never a reusable result). */
const THREW: unique symbol = Symbol('threw');

/** The placeholder of an absent item output (MODEL line 140): null for a leaf, {} or [] for a container. */
function placeholder(ntype: number): unknown {
  return ntype === NT_OBJECT ? {} : ntype === NT_ARRAY ? [] : null;
}

const EMPTY_LIST: readonly unknown[] = Object.freeze([]);

function isEmptyObject(v: unknown): boolean {
  for (const _ in v as object) return false;
  return true;
}

/** Same keys with `same` values: the earlier output object is kept. */
function shallowSame(a: unknown, b: unknown): boolean {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  if (ka.length !== Object.keys(b as object).length) return false;
  for (const k of ka) if (!(k in (b as object)) || !same((a as any)[k], (b as any)[k])) return false;
  return true;
}

/** A plain object value: the only source an object field reads keys from. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const EMPTY: Record<string, unknown> = Object.freeze({}) as Record<string, unknown>;

/**
 * Check counters, outside the model: passed to a form at construction by a differential script that prints them.
 * restores and departures count commit-rule applications (D1, D2); producedChanges container outputs changed during
 * Solve (C3); injected effective injection writes; throws expressions that threw; repeats loop sweeps after a changed
 * sweep; extrasSeen stored objects read with undeclared keys (X1); quietChanges local changes that left the output at
 * the path unchanged (S1); groupDefaults default fills that took a group element (V5); waited defaults that waited
 * behind another pending field (W4).
 */
export interface Instrument {
  restores: number;
  departures: number;
  producedChanges: number;
  injected: number;
  throws: number;
  repeats: number;
  extrasSeen: number;
  quietChanges: number;
  groupDefaults: number;
  waited: number;
}

/** A fresh instrument with every counter at zero. */
export function createInstrument(): Instrument {
  return { restores: 0, departures: 0, producedChanges: 0, injected: 0, throws: 0, repeats: 0, extrasSeen: 0, quietChanges: 0, groupDefaults: 0, waited: 0 };
}

/** Harness surface (`ScenarioEngine`). */
export const probeEngine = {
  create(schema: unknown, initialValue: unknown, context?: Readonly<Record<string, unknown>>, instrument?: Instrument): ProbeNode {
    const form = new Form(compile(schema as Record<string, unknown>), initialValue, context, instrument);
    return form.node(0);
  },
  setContext(root: ProbeNode, context: Readonly<Record<string, unknown>>) {
    (root as unknown as { form: Form }).form.setContext(context);
  },
  /** The harness's group write: every member written with 1 inside one batch (as adaptCurrentBundle does). */
  writeBatch(root: ProbeNode, members: readonly ProbeNode[]) {
    root.batch(() => {
      for (const node of members) node.setValue(1);
    });
  },
  /** Delivery is synchronous: nothing is pending after an operation. */
  async settle() {},
};

/** The same surface with the graph cache disabled: every `create` compiles the schema. */
export const probeEngineUncached = {
  ...probeEngine,
  create(schema: unknown, initialValue: unknown, context?: Readonly<Record<string, unknown>>, instrument?: Instrument): ProbeNode {
    const g = compileGraph(schema as Record<string, unknown>, '', 0, null, schema as Record<string, unknown>, new Map());
    finalize(g, false, new Set());
    const form = new Form(g, initialValue, context, instrument);
    return form.node(0);
  },
};
