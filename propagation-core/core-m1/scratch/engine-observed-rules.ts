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
}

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
  const g = compileGraph(schema);
  graphs.set(schema, g);
  return g;
}

/** Compile an authored schema into a fresh static graph, without the cache. */
function compileGraph(schema: Record<string, unknown>): Graph {
  const g: Graph = {
    count: 0, pointer: [], parent: [], key: [], kind: [], depth: [], maxDepth: 0, children: [], childByKey: [],
    byPointer: new Map(), defaults: [], formula: [], reads: [], readers: [], rank: [], flagOf: [], owner: [],
    ownGate: [], branchGates: [], gated: [], contextSlots: [],
  };
  const expressions: (string | null)[] = [];
  const base: string[] = [];
  const declaration: unknown[] = [];
  const add = (kind: number, pointer: string, key: string, up: number, d: number, expression: string | null, from: string) => {
    const id = g.count++;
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
      if (items === null || typeof items !== 'object' || Object.keys(items).length !== 1 || items.type !== 'number')
        unsupported(`array items other than { type: 'number' } at ${pointer}`);
      if (d + 1 > g.maxDepth) g.maxDepth = d + 1;
    }
  };
  visit(schema, '', '', -1, 0, -1);
  const contextIds = new Map<string, number>();
  const declared = g.count;
  for (let id = 0; id < declared; id++) {
    g.formula.push(null);
    g.reads.push([]);
  }
  for (let id = 0; id < declared; id++) {
    const source = expressions[id];
    if (source === null) continue;
    const from = base[id];
    const { evaluate, reads } = compileExpression(source, (ptr) => {
      if (ptr.startsWith('@')) {
        if (!ptr.startsWith('@.') || ptr.length < 3 || ptr.slice(2).includes('.') || ptr.includes('/')) unsupported(`context pointer ${ptr}`);
        const name = ptr.slice(2);
        let slot = contextIds.get(name);
        if (slot === undefined) {
          slot = add(CONTEXT, '', name, -1, 0, null, '');
          contextIds.set(name, slot);
          g.contextSlots.push([name, slot]);
          g.formula.push(null);
          g.reads.push([]);
        }
        return slot;
      }
      const targets = (g.byPointer.get(resolvePointer(from, ptr)) ?? []).filter((t) => g.kind[t] === NUMBER);
      if (targets.length !== 1) unsupported(`pointer ${ptr} at ${from}`);
      return targets[0];
    });
    g.formula[id] = evaluate;
    g.reads[id] = reads;
  }
  for (let id = 0; id < g.count; id++) g.readers.push([]);
  for (let id = 0; id < g.count; id++) for (const r of g.reads[id]) g.readers[r].push(id);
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
    const out = [...g.reads[id]];
    for (const r of g.reads[id]) out.push(...chain(r));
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

/** Public node: a view of one occurrence of one form; created on first access. */
class ProbeNode {
  constructor(private readonly form: Form, readonly id: number) {}
  get value(): unknown {
    return this.form.published[this.id];
  }
  get isVisible(): boolean {
    const flag = this.id < this.form.graph.count ? this.form.graph.flagOf[this.id] : -1;
    return flag < 0 ? true : !!this.form.solved[flag];
  }
  get isActive(): boolean {
    return this.form.live[this.id];
  }
  find(path: string): ProbeNode | null {
    return this.form.find(path);
  }
  setValue(value: unknown): void {
    this.form.write(this.id, value);
  }
  insert(index: number, value: number): ProbeNode {
    return this.form.insert(this.id, index, value);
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

/** One mounted form: state arrays by occurrence id; array items are occurrences appended after the static ones. */
class Form {
  readonly parent: number[];
  readonly depth: number[];
  readonly kind: number[];
  /** Stored source (a derived field: its held value). */
  readonly stored: unknown[];
  /** Read view of the solved state: a field's output, ⊥ (undefined) when it is not live; a flag's boolean. */
  readonly solved: unknown[];
  /** What a node publishes: replaced at commit only when the solved value changed structurally. */
  readonly published: unknown[];
  readonly live: boolean[];
  readonly changedAt: number[];
  readonly verifiedAt: number[];
  readonly queuedAt: number[];
  readonly builtAt: number[];
  readonly listedAt: number[];
  /** Operation that last supplied a portion to the field; node type last held at a multi-type address. */
  readonly suppliedAt: number[];
  readonly heldKind: number[];
  /** Operation that wrote a multi-type address while it was not live; operation of the last whole write here. */
  readonly offWrittenAt: number[];
  readonly wholeAt: number[];
  /** Revision that made the derived occurrence stale (whole write at an ancestor, or appearance). */
  readonly forcedAt: number[];
  /** Operation in which the field appeared, and in which its default opportunity was used. */
  readonly appearedAt: number[];
  readonly markedAt: number[];
  readonly nodes: (ProbeNode | undefined)[];
  readonly listeners: ((() => void)[] | undefined)[];
  readonly items: (number[] | undefined)[];
  revision = 0;
  /** Operation counter (an operation spans several revisions when defaults fill). */
  operation = 0;
  /** Load scope: a derived field with a supplied initial value holds it. */
  private loading = false;
  private readonly initialHeld: boolean[];
  private readonly heap: number[] = [];
  private readonly changed: number[] = [];
  private readonly appeared: number[] = [];
  /** Derived fields evaluated in this operation: their f(c) holds only for this operation's Solve. */
  private readonly evaluated: number[] = [];
  private readonly buckets: number[][];

  constructor(readonly graph: Graph, initial: unknown, context: Readonly<Record<string, unknown>> | undefined) {
    const g = graph;
    const n = g.count;
    this.parent = g.parent.slice();
    this.depth = g.depth.slice();
    this.kind = g.kind.slice();
    this.stored = new Array(n).fill(undefined);
    this.solved = new Array(n).fill(undefined);
    this.published = new Array(n).fill(undefined);
    this.live = new Array(n).fill(false);
    this.changedAt = new Array(n).fill(0);
    this.verifiedAt = new Array(n).fill(0);
    this.queuedAt = new Array(n).fill(-1);
    this.builtAt = new Array(n).fill(-1);
    this.listedAt = new Array(n).fill(-1);
    this.suppliedAt = new Array(n).fill(-1);
    this.heldKind = new Array(n).fill(-1);
    this.offWrittenAt = new Array(n).fill(-1);
    this.wholeAt = new Array(n).fill(-1);
    this.forcedAt = new Array(n).fill(-1);
    this.appearedAt = new Array(n).fill(-1);
    this.markedAt = new Array(n).fill(-1);
    this.initialHeld = new Array(n).fill(false);
    this.nodes = new Array(n).fill(undefined);
    this.listeners = new Array(n).fill(undefined);
    this.items = new Array(n).fill(undefined);
    this.buckets = Array.from({ length: g.maxDepth + 1 }, () => []);
    this.installInitial(0, initial);
    for (const [name, slot] of g.contextSlots) this.stored[slot] = this.solved[slot] = context?.[name];
    // Load: every formula, flag and gate evaluates; the root appears, and with it every admitted field.
    this.loading = true;
    this.operation++;
    const rev = ++this.revision;
    this.changed.length = 0;
    this.appeared.length = 0;
    for (let id = 0; id < n; id++)
      if (g.formula[id]) {
        if (g.kind[id] === NUMBER && this.stored[id] !== undefined) this.initialHeld[id] = true;
        this.forcedAt[id] = rev;
        this.enqueue(id);
      }
    this.relive(0);
    this.settle();
    this.loading = false;
    this.changed.length = 0;
    for (let id = this.stored.length - 1; id >= 0; id--)
      if ((this.kind[id] === OBJECT || this.kind[id] === ARRAY) && this.live[id]) this.solved[id] = this.build(id);
    for (let id = 0; id < this.stored.length; id++) this.published[id] = this.solved[id];
    this.holdEvaluated();
  }

  node(id: number): ProbeNode {
    return (this.nodes[id] ??= new ProbeNode(this, id));
  }

  /** The live occurrence of a child name, -1 when none is live. */
  private liveChild(id: number, key: string): number {
    const list = this.graph.childByKey[id]!.get(key);
    if (list === undefined) return -1;
    for (let i = 0; i < list.length; i++) if (this.live[list[i]]) return list[i];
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
        if (next === undefined || String(Number(segment)) !== segment) return null;
        id = next;
      } else return null;
      from = to + 1;
    }
    return this.node(id);
  }

  private allocateItem(array: number, value: unknown): number {
    const id = this.stored.length;
    this.parent.push(array);
    this.depth.push(this.depth[array] + 1);
    this.kind.push(NUMBER);
    this.stored.push(value);
    this.solved.push(value);
    this.published.push(value);
    this.live.push(this.live[array]);
    this.changedAt.push(this.revision);
    this.verifiedAt.push(0);
    this.queuedAt.push(-1);
    this.builtAt.push(-1);
    this.listedAt.push(-1);
    this.forcedAt.push(-1);
    this.appearedAt.push(-1);
    this.markedAt.push(-1);
    this.initialHeld.push(false);
    this.nodes.push(undefined);
    this.listeners.push(undefined);
    this.items.push(undefined);
    return id;
  }

  /** Store the load data: every declared field takes its portion, live or not (a never-held portion). */
  private installInitial(id: number, value: unknown) {
    const g = this.graph;
    const kind = this.kind[id];
    if (kind === NUMBER) {
      this.stored[id] = value;
      return;
    }
    if (kind === ARRAY) {
      const list: number[] = [];
      this.items[id] = list;
      if (value === undefined) return;
      if (!Array.isArray(value)) unsupported(`non-array load at ${g.pointer[id]}`);
      for (let i = 0; i < value.length; i++) list.push(this.allocateItem(id, value[i]));
      return;
    }
    if (value !== undefined && (value === null || typeof value !== 'object' || Array.isArray(value))) unsupported(`non-object load at ${g.pointer[id] || '/'}`);
    const record = value as Record<string, unknown> | undefined;
    for (const child of g.children[id]) {
      const portion = record?.[g.key[child]];
      this.installInitial(child, portion !== undefined && fits(this.kind[child], portion) ? portion : undefined);
    }
  }

  /** A container's output: its live children's outputs; an empty container child is omitted (`omitEmpty`). */
  private build(id: number): unknown {
    if (this.kind[id] === ARRAY) {
      const list = this.items[id]!;
      const out = new Array(list.length);
      for (let i = 0; i < list.length; i++) out[i] = this.solved[list[i]];
      return out;
    }
    const g = this.graph;
    const out: Record<string, unknown> = {};
    const children = g.children[id];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const value = this.solved[child];
      if (value === undefined) continue;
      if (this.kind[child] === OBJECT ? isEmptyObject(value) : this.kind[child] === ARRAY && (value as unknown[]).length === 0) continue;
      out[g.key[child]] = value;
    }
    return out;
  }

  /**
   * Set a live number field's read value. A value that differs only by identity (the signs of zero) recomposes
   * the ancestors' outputs but is no change for readers or for the node, which compare structurally.
   */
  private setLeaf(id: number, value: unknown) {
    const old = this.solved[id];
    this.solved[id] = value;
    if (Object.is(old, value)) return;
    this.list(id);
    if (same(old, value)) return;
    this.changedAt[id] = this.revision;
    this.enqueueReaders(id);
  }

  private markChanged(id: number) {
    this.list(id);
    this.changedAt[id] = this.revision;
  }

  /** Record an occurrence for the commit's rebuild and notification, once per revision. */
  private list(id: number) {
    if (this.listedAt[id] !== this.revision) this.changed.push(id);
    this.listedAt[id] = this.revision;
  }

  /**
   * Install a write into the stored sources. A whole write of an object sets the keys it names, clears the sources
   * of live descendants it does not name and keeps those of fields that are not live (MODEL How a write is judged);
   * it makes every live derived descendant stale.
   */
  private install(id: number, value: unknown, whole: boolean) {
    const g = this.graph;
    const kind = this.kind[id];
    if (kind === NUMBER) {
      if (whole && g.formula[id]) {
        // The written value becomes the held source; the stale rule then decides the value (MODEL Settlement).
        // Equality is judged only at the write's addressed path (MODEL How a write is judged), not per key.
        if (value !== undefined) this.stored[id] = value;
        if (this.live[id]) {
          this.forcedAt[id] = this.revision;
          this.enqueue(id);
        }
        return;
      }
      if (whole ? Object.is(this.stored[id], value) : same(this.stored[id], value)) return;
      this.stored[id] = value;
      if (this.live[id]) this.setLeaf(id, readNumber(value));
      return;
    }
    if (kind === ARRAY) {
      const list = this.items[id]!;
      if (!Array.isArray(value) || value.length !== list.length) unsupported(`array write changing the extent at ${g.pointer[id]}`);
      for (let i = 0; i < list.length; i++) this.install(list[i], value[i], true);
      return;
    }
    if (value !== undefined && (value === null || typeof value !== 'object' || Array.isArray(value))) unsupported(`non-object write at ${g.pointer[id] || '/'}`);
    const record = (value ?? {}) as Record<string, unknown>;
    const children = g.children[id];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const name = g.key[child];
      const supplied = record[name] !== undefined;
      if (supplied && fits(this.kind[child], record[name])) {
        this.suppliedAt[child] = this.operation;
        if (!this.live[child] && g.childByKey[id]!.get(name)!.length > 1) this.offWrittenAt[child] = this.operation;
        this.install(child, record[name], true);
      }
      else if (this.live[child]) this.install(child, undefined, true);
      // One slot per address holds one tagged thing: a value of another node type replaces this type's source.
      else if (supplied) this.clearSources(child);
    }
  }

  /**
   * Recompute a field's liveness from its parent and gates; on a change, update its read value and its subtree.
   * Appearance makes a derived field stale and opens a default opportunity; departure keeps the source.
   */
  private relive(id: number) {
    const g = this.graph;
    const up = this.parent[id];
    let on = up < 0 || this.live[up];
    if (on && id < g.count) {
      const own = g.ownGate[id];
      if (own >= 0 && this.solved[own] !== true) on = false;
      const gates = g.branchGates[id];
      if (on && gates !== null) {
        on = false;
        for (let i = 0; i < gates.length; i++) if (this.solved[gates[i]] === true) on = true;
      }
    }
    if (on === this.live[id]) return;
    this.live[id] = on;
    const kind = this.kind[id];
    if (on) {
      this.appearedAt[id] = this.operation;
      this.appeared.push(id);
      this.discardOtherTypes(id);
    }
    if (kind === NUMBER) {
      if (!on) this.setLeaf(id, undefined);
      else if (id < g.count && g.formula[id]) {
        this.forcedAt[id] = this.revision;
        this.enqueue(id);
      } else this.setLeaf(id, readNumber(this.stored[id]));
      return;
    }
    if (!on) this.solved[id] = undefined;
    this.markChanged(id);
    if (kind === ARRAY) {
      for (const item of this.items[id]!) this.relive(item);
      return;
    }
    const children = g.children[id];
    for (let i = 0; i < children.length; i++) this.relive(children[i]);
  }

  /**
   * Admission at an address declared with several node types (MODEL Field instances and sources): a kept source
   * belongs to the node type of the instance that held it, so an entering field of another type discards it
   * unless this operation supplied it; the other types' kept sources are discarded.
   */
  private discardOtherTypes(id: number) {
    const g = this.graph;
    const up = this.parent[id];
    if (up < 0 || id >= g.count) return;
    const list = g.childByKey[up]!.get(g.key[id])!;
    if (list.length < 2) return;
    const held = this.heldKind[list[0]];
    if (held >= 0 && held !== this.kind[id] && this.suppliedAt[id] !== this.operation) this.clearSources(id);
    else if (this.offWrittenAt[id] >= 0) {
      // A portion written while no instance was live here is discarded when a whole write at an ancestor admits it.
      for (let a = up; a >= 0 && this.offWrittenAt[id] < this.operation; a = this.parent[a])
        if (this.wholeAt[a] === this.operation) {
          this.clearSources(id);
          break;
        }
    }
    this.offWrittenAt[id] = -1;
    this.heldKind[list[0]] = this.kind[id];
    for (const other of list) if (other !== id) this.clearSources(other);
  }

  private clearSources(id: number) {
    if (this.kind[id] === NUMBER) this.stored[id] = undefined;
    else if (this.kind[id] === OBJECT) for (const c of this.graph.children[id]) this.clearSources(c);
  }

  private enqueueReaders(id: number) {
    const readers = this.graph.readers[id];
    if (readers === undefined) return;
    for (let i = 0; i < readers.length; i++) this.enqueue(readers[i]);
  }

  /** Add a formula occurrence once per revision to a binary min-heap keyed by rank. */
  private enqueue(r: number) {
    if (this.queuedAt[r] === this.revision) return;
    this.queuedAt[r] = this.revision;
    const rank = this.graph.rank;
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
    const rank = this.graph.rank;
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
    const g = this.graph;
    const rev = this.revision;
    while (this.heap.length) {
      const d = this.popLowestRank();
      const kind = g.kind[d];
      if (kind === NUMBER && !this.live[d]) continue;
      const reads = g.reads[d];
      let stale = this.forcedAt[d] === rev;
      for (let i = 0; i < reads.length; i++) if (this.changedAt[reads[i]] > this.verifiedAt[d]) stale = true;
      if (!stale) {
        // MODEL `derived`: a reached field whose key is unchanged takes its held value.
        if (kind === NUMBER) this.setLeaf(d, readNumber(this.stored[d]));
        continue;
      }
      this.verifiedAt[d] = rev;
      if (kind === NUMBER) {
        // MODEL `derived`: value = f(c) when stale; storing it is a write, dropped when structurally equal to the
        // held source; a throwing expression keeps the held value. Its readers are reached either way.
        let value = this.stored[d];
        if (!(this.loading && this.initialHeld[d])) {
          try {
            value = g.formula[d]!(this.solved);
          } catch {
            continue;
          }
          if (!same(value, this.stored[d])) this.stored[d] = value;
        }
        this.setLeaf(d, readNumber(value));
        this.evaluated.push(d);
        this.enqueueReaders(d);
        continue;
      }
      let result: boolean;
      try {
        result = !!g.formula[d]!(this.solved);
      } catch {
        result = false;
      }
      if (result === this.solved[d]) continue;
      this.solved[d] = result;
      this.changedAt[d] = rev;
      if (kind === FLAG) this.markChanged(d);
      else for (const field of g.gated[d]) this.relive(field);
    }
  }

  /**
   * Solve, then the defaults reaction: one appeared, live, empty field with a default per step, in declaration
   * order, each step installed as a write and solved before the next is chosen (MODEL Defaults, one at a time).
   */
  private settle() {
    this.propagate();
    const g = this.graph;
    const op = this.operation;
    const appeared = this.appeared;
    let cursor = 0;
    let sorted = 0;
    for (;;) {
      if (appeared.length > sorted) {
        const rest = appeared.slice(cursor).sort((a, b) => a - b);
        appeared.length = cursor;
        for (let i = 0; i < rest.length; i++) appeared.push(rest[i]);
        sorted = appeared.length;
      }
      while (cursor < appeared.length) {
        const id = appeared[cursor];
        if (id < g.count && g.defaults[id] !== undefined && this.live[id] && this.markedAt[id] !== op &&
            this.appearedAt[id] === op && readNumber(this.stored[id]) === undefined) break;
        cursor++;
      }
      if (cursor === appeared.length) break;
      const pick = appeared[cursor++];
      this.markedAt[pick] = op;
      this.revision++;
      this.install(pick, g.defaults[pick], false);
      this.propagate();
    }
    this.appeared.length = 0;
  }

  /** Rebuild the live ancestors of changed occurrences deepest first, keep equal outputs, notify changed nodes. */
  private commit() {
    const changed = this.changed;
    if (!changed.length) return;
    const op = this.operation;
    const buckets = this.buckets;
    const count = changed.length;
    for (let i = 0; i < count; i++) {
      const id = changed[i];
      let up = this.kind[id] === OBJECT || this.kind[id] === ARRAY ? id : this.parent[id];
      while (up >= 0 && this.builtAt[up] !== op) {
        this.builtAt[up] = op;
        buckets[this.depth[up]].push(up);
        up = this.parent[up];
      }
    }
    const notify: number[] = [];
    for (let i = 0; i < count; i++) {
      const id = changed[i];
      if (this.kind[id] === OBJECT || this.kind[id] === ARRAY) continue;
      if (this.kind[id] === FLAG || !same(this.published[id], this.solved[id])) notify.push(id);
    }
    for (let d = buckets.length - 1; d >= 0; d--) {
      const bucket = buckets[d];
      for (let i = 0; i < bucket.length; i++) {
        const id = bucket[i];
        if (this.live[id]) {
          const out = this.build(id);
          if (!shallowSame(out, this.solved[id])) this.solved[id] = out;
        }
        if (this.published[id] !== this.solved[id]) notify.push(id);
      }
      bucket.length = 0;
    }
    const owner = this.graph.owner;
    for (let i = 0; i < notify.length; i++) {
      const id = notify[i];
      if (this.kind[id] !== FLAG) this.published[id] = this.solved[id];
      const list = this.listeners[this.kind[id] === FLAG ? owner[id] : id];
      if (list) for (let j = 0; j < list.length; j++) list[j]();
    }
  }

  /**
   * After the commit, an evaluated derived field's value becomes its held source for later Solves (MODEL `derived`:
   * value = held(p) when not stale; the store of f(c) is dropped when structurally equal to the held source).
   * Structurally equal values only, so no reader or node changes.
   */
  private holdEvaluated() {
    const evaluated = this.evaluated;
    for (let i = 0; i < evaluated.length; i++) {
      const id = evaluated[i];
      if (this.live[id]) this.solved[id] = readNumber(this.stored[id]);
    }
    evaluated.length = 0;
  }

  /** One operation: install, settle, rebuild changed ancestors, publish. An equal whole write is dropped. */
  write(id: number, value: unknown) {
    const whole = this.kind[id] !== NUMBER;
    if (whole && deepSame(value, this.solved[id])) return;
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    if (whole && id < this.graph.count) this.wholeAt[id] = this.operation;
    this.install(id, value, whole);
    this.settle();
    this.commit();
    this.holdEvaluated();
  }

  /** One operation: install the changed context keys some expression reads, then settle as a write. */
  setContext(context: Readonly<Record<string, unknown>>) {
    this.operation++;
    const rev = ++this.revision;
    this.changed.length = 0;
    const slots = this.graph.contextSlots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i][1];
      const value = context[slots[i][0]];
      if (same(this.solved[slot], value)) continue;
      this.stored[slot] = this.solved[slot] = value;
      this.changedAt[slot] = rev;
      this.enqueueReaders(slot);
    }
    this.settle();
    this.commit();
    this.holdEvaluated();
  }

  /** One operation: a new item occurrence enters the list at `index`; the other items keep their occurrences. */
  insert(array: number, index: number, value: unknown): ProbeNode {
    if (this.kind[array] !== ARRAY) unsupported(`insert on a non-array at ${this.graph.pointer[array] ?? 'an item'}`);
    const list = this.items[array]!;
    if (!(index >= 0 && index <= list.length)) unsupported(`insert index ${index}`);
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    const id = this.allocateItem(array, value);
    list.splice(index, 0, id);
    this.changed.push(id);
    this.commit();
    return this.node(id);
  }
}

function isEmptyObject(v: unknown): boolean {
  for (const _ in v as object) return false;
  return true;
}

/** Same keys with identical values (Object.is): the earlier output object is kept. */
function shallowSame(a: unknown, b: unknown): boolean {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  if (ka.length !== Object.keys(b as object).length) return false;
  for (const k of ka) if (!(k in (b as object)) || !Object.is((a as any)[k], (b as any)[k])) return false;
  return true;
}

/** Whether a written value has the node type of a field (a number for a number field, an object for an object). */
function fits(kind: number, value: unknown): boolean {
  if (kind === NUMBER) return typeof value !== 'object' || value === null;
  if (kind === ARRAY) return Array.isArray(value);
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Harness surface (`ScenarioEngine`). */
export const probeEngine = {
  create(schema: unknown, initialValue: unknown, context?: Readonly<Record<string, unknown>>): ProbeNode {
    const form = new Form(compile(schema as Record<string, unknown>), initialValue, context);
    return form.node(0);
  },
  setContext(root: ProbeNode, context: Readonly<Record<string, unknown>>) {
    (root as unknown as { form: Form }).form.setContext(context);
  },
};

/** The same surface with the graph cache disabled: every `create` compiles the schema. */
export const probeEngineUncached = {
  ...probeEngine,
  create(schema: unknown, initialValue: unknown, context?: Readonly<Record<string, unknown>>): ProbeNode {
    const form = new Form(compileGraph(schema as Record<string, unknown>), initialValue, context);
    return form.node(0);
  },
};
