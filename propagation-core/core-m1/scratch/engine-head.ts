// Probe engine: change propagation over a static graph compiled once per authored schema.
// Supports `type: 'object'` with `properties` and gated `oneOf`/`anyOf` branches (each branch an object with
// `properties` and an optional `controls.active`, resolved from the host), `type: 'number'` with an optional
// `default`, `type: 'array'` whose `items` is `{ type: 'number' }`, `controls.derived` (held derivation),
// `controls.visible` (a flag) and `controls.active` (a presence gate). Every other keyword or control throws
// "unsupported". Presence and selection are derived flags with recorded reads; liveness follows MODEL Selection.
import { isDeepStrictEqual } from 'node:util';
import { compileExpression, resolvePointer } from './expr';

const OBJECT = 0;
const NUMBER = 1;
const ARRAY = 2;
/** A `controls.visible` flag of its owner field: a derived boolean outside the value tree. */
const FLAG = 3;
/** One context key read by some expression. */
const CONTEXT = 4;
/** A presence gate: a field's own `controls.active` or a branch's `controls.active`. */
const GATE = 5;

/** Static graph of one authored schema: one occurrence per field, flag, gate and read context key (root = 0). */
interface Graph {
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
}

/** Rank span of one nesting level (MODEL line 212: an item reads only its own instance and enclosing scopes). */
const LEVEL_SPAN = 1 << 20;

const graphs = new WeakMap<object, Graph>();
const FIELD_KEYS = new Set(['type', 'properties', 'items', 'controls', 'default', 'oneOf', 'anyOf']);
const BRANCH_KEYS = new Set(['properties', 'controls']);

function unsupported(message: string): never {
  throw new Error(`unsupported: ${message}`);
}

/** Read of a source at a number field (MODEL Output, conversion table): a finite number, else absent. */
function readNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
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
  const g = compileGraph(schema, '', 0, null);
  graphs.set(schema, g);
  return g;
}

/** Compile an authored schema (or an item template at `prefix`) into a fresh static graph, without the cache. */
function compileGraph(schema: Record<string, unknown>, prefix: string, level: number, outer: Graph['outer']): Graph {
  const g: Graph = {
    count: 0, pointer: [], parent: [], key: [], kind: [], depth: [], maxDepth: 0, slot: [], children: [], childByKey: [],
    byPointer: new Map(), defaults: [], formula: [], reads: [], readers: [], rank: [], flagOf: [], owner: [],
    ownGate: [], branchGates: [], gated: [], contextSlots: [], level, template: [], externals: [], outer, view: [],
  };
  const arrays: [number, Record<string, unknown>][] = [];
  const expressions: (string | null)[] = [];
  const base: string[] = [];
  const declaration: unknown[] = [];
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
    g.flagOf.push(-1);
    g.owner.push(-1);
    g.ownGate.push(-1);
    g.branchGates.push(null);
    g.gated.push([]);
    g.template.push(null);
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
  const visit = (node: Record<string, unknown>, pointer: string, key: string, up: number, d: number, branch: number) => {
    for (const k of Object.keys(node)) if (!FIELD_KEYS.has(k)) unsupported(`keyword ${k} at ${pointer || '/'}`);
    const controls = (node.controls ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(controls))
      if (k !== 'derived' && k !== 'visible' && k !== 'active') unsupported(`control ${k} at ${pointer}`);
    if (controls.derived !== undefined && typeof controls.derived !== 'string') unsupported(`derived form at ${pointer}`);
    if (controls.visible !== undefined && typeof controls.visible !== 'string') unsupported(`visible form at ${pointer}`);
    const derived = (controls.derived as string | undefined) ?? null;
    const kind = node.type === 'object' ? OBJECT : node.type === 'number' ? NUMBER : node.type === 'array' ? ARRAY : -1;
    if (kind < 0) unsupported(`type ${String(node.type)} at ${pointer || '/'}`);
    if (kind !== NUMBER && (derived !== null || node.default !== undefined)) unsupported(`derived or default on a container at ${pointer || '/'}`);
    if (derived !== null && node.default !== undefined) unsupported(`derived with default at ${pointer}`);
    if (kind !== OBJECT && (node.properties !== undefined || node.oneOf !== undefined || node.anyOf !== undefined)) unsupported(`properties at ${pointer}`);
    if ((kind === ARRAY) !== (node.items !== undefined)) unsupported(`items at ${pointer || '/'}`);
    if (up < 0 && controls.active !== undefined) unsupported('active on the root');
    if (up < 0 && (derived !== null || node.default !== undefined)) unsupported(`derived or default on an item template root at ${pointer}`);
    // One address, one node type: declarations of one name with the same type are one field (MODEL Selection).
    const twins = up >= 0 ? g.childByKey[up]!.get(key) ?? [] : [];
    const twin = twins.find((t) => g.kind[t] === kind);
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
      for (const keyword of ['oneOf', 'anyOf']) {
        const entries = node[keyword];
        if (entries === undefined) continue;
        if (!Array.isArray(entries)) unsupported(`${keyword} form at ${pointer || '/'}`);
        for (const entry of entries as Record<string, unknown>[]) {
          for (const k of Object.keys(entry)) if (!BRANCH_KEYS.has(k)) unsupported(`branch keyword ${k} at ${pointer || '/'}`);
          const bc = (entry.controls ?? {}) as Record<string, unknown>;
          for (const k of Object.keys(bc)) if (k !== 'active') unsupported(`branch control ${k} at ${pointer || '/'}`);
          // A branch without a gate is always on (a plain disjunction selects nothing by itself).
          const flag = bc.active === undefined ? -1 : gate(bc.active, id, pointer);
          const props = (entry.properties ?? {}) as Record<string, Record<string, unknown>>;
          for (const name of Object.keys(props)) visit(props[name], `${pointer}/${name}`, name, id, d + 1, flag);
        }
      }
    } else if (kind === ARRAY) {
      const items = node.items as Record<string, unknown>;
      if (items === null || typeof items !== 'object' || Array.isArray(items)) unsupported(`array items form at ${pointer}`);
      arrays.push([id, items]);
      if (d + 1 > g.maxDepth) g.maxDepth = d + 1;
    }
  };
  visit(schema, prefix, '', -1, 0, -1);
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
    const targets = (g.byPointer.get(abs) ?? []).filter((t) => g.kind[t] === NUMBER);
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
  // Item templates compile once, after this graph's own reads (they may add context slots to the form).
  for (const [id, items] of arrays) g.template[id] = compileGraph(items, `${g.pointer[id]}/*`, level + 1, locate);
  for (let id = 0; id < g.count; id++) g.readers.push([]);
  for (let id = 0; id < g.count; id++) for (const r of g.reads[id]) if (r < g.count) g.readers[r].push(id);
  // Gates deciding an occurrence's liveness: its own, its branch gates, and those of its ancestors.
  const chain = (id: number): number[] => {
    const out: number[] = [];
    for (let at = id; at >= 0; at = g.parent[at]) {
      if (g.ownGate[at] >= 0) out.push(g.ownGate[at]);
      for (const b of g.branchGates[at] ?? []) out.push(b);
    }
    return out;
  };
  // Rank: a formula follows what it reads and every gate deciding the liveness of what it reads (and, for a
  // derived field, of itself, since appearance makes it stale). A cycle is unsupported.
  const deps = (id: number) => {
    // An external read belongs to an enclosing level, ranked below this whole level (R3).
    const local = g.reads[id].filter((r) => r < g.count);
    const out = [...local];
    for (const r of local) out.push(...chain(r));
    if (g.kind[id] === NUMBER) out.push(...chain(id));
    return out;
  };
  g.rank = new Array(g.count).fill(-1);
  const state = new Uint8Array(g.count);
  let next = 0;
  const place = (id: number) => {
    if (state[id] === 2) return;
    if (state[id] === 1) unsupported(`cycle through ${g.pointer[id]}`);
    state[id] = 1;
    for (const r of deps(id)) if (g.formula[r]) place(r);
    state[id] = 2;
    g.rank[id] = next++;
  };
  for (let id = 0; id < g.count; id++) if (g.formula[id]) place(id);
  return g;
}

