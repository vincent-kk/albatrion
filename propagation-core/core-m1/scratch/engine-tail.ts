/** Public node: a view of one occurrence of one form; created on first access. */
class ProbeNode {
  constructor(private readonly form: Form, readonly id: number) {}
  get value(): unknown {
    return this.form.published[this.id];
  }
  get isVisible(): boolean {
    const f = this.form;
    const flag = f.tmpl[this.id].flagOf[f.local[this.id]];
    return flag < 0 ? true : !!f.solved[f.inst[this.id][flag]];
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
  insert(index: number, value: unknown): ProbeNode {
    return this.form.insert(this.id, index, value);
  }
  push(value: unknown): ProbeNode {
    return this.form.insert(this.id, this.form.items[this.id]?.length ?? -1, value);
  }
  remove(index: number): void {
    this.form.remove(this.id, index);
  }
  pop(): void {
    this.form.remove(this.id, (this.form.items[this.id]?.length ?? 0) - 1);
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
class Form {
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
  readonly verifiedAt: number[] = [];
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
  revision = 0;
  /** Operation counter (an operation spans several revisions when defaults fill). */
  operation = 0;
  /** Expressions that threw (the held value is kept); readable by a check. */
  throws = 0;
  /** Load scope (MODEL line 391): a derived field with a supplied initial value holds it. */
  private loading = false;
  private readonly initialHeld: boolean[] = [];
  private readonly heap: number[] = [];
  private readonly changed: number[] = [];
  private readonly appeared: number[] = [];
  /** Operation scratch: the address slots the current operation's write supplied (cleared per operation). */
  private readonly supplied = new Set<number>();
  private readonly buckets: number[][] = [];

  constructor(readonly graph: Graph, initial: unknown, context: Readonly<Record<string, unknown>> | undefined) {
    // Load: every formula, flag and gate evaluates; the root appears, and with it every admitted field.
    this.operation++;
    this.revision++;
    this.loading = true;
    this.changed.length = 0;
    this.appeared.length = 0;
    const map = this.instantiate(graph, null, -1, 0);
    this.installInitial(0, initial);
    for (const [name, slot] of graph.contextSlots) this.stored[slot] = this.solved[slot] = context?.[name];
    this.activate(graph, map);
    this.relive(0);
    this.settle();
    this.loading = false;
    this.changed.length = 0;
    for (let id = this.stored.length - 1; id >= 0; id--)
      if ((this.kind[id] === OBJECT || this.kind[id] === ARRAY) && this.live[id]) this.solved[id] = this.build(id);
    for (let id = 0; id < this.stored.length; id++) this.published[id] = this.solved[id];
    this.supplied.clear();
  }

  node(id: number): ProbeNode {
    return (this.nodes[id] ??= new ProbeNode(this, id));
  }

  /** Allocate one instance of a graph: occurrences base..base+count-1 and its map (R2). */
  private instantiate(T: Graph, enclosing: number[] | null, up: number, depth0: number): number[] {
    const base = this.stored.length;
    const c = T.count;
    const map = new Array<number>(c + T.externals.length);
    for (let i = 0; i < c; i++) map[i] = base + i;
    for (let e = 0; e < T.externals.length; e++) map[c + e] = enclosing![T.externals[e]];
    const level = T.level * LEVEL_SPAN;
    for (let i = 0; i < c; i++) {
      const p = T.parent[i];
      this.tmpl.push(T);
      this.local.push(i);
      this.inst.push(map);
      this.rank.push(T.rank[i] < 0 ? -1 : level + T.rank[i]);
      this.parent.push(p >= 0 ? map[p] : i === 0 ? up : -1);
      this.depth.push(depth0 + T.depth[i]);
      this.kind.push(T.kind[i]);
      this.slot.push(map[T.slot[i]]);
      this.holder.push(-1);
      this.stored.push(undefined);
      this.solved.push(undefined);
      this.published.push(undefined);
      this.live.push(false);
      this.changedAt.push(0);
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
      this.items.push(T.kind[i] === ARRAY ? [] : undefined);
      this.extReaders.push(undefined);
    }
    for (let i = 0; i < c; i++) {
      if (!T.formula[i]) continue;
      const reads = T.reads[i];
      for (let j = 0; j < reads.length; j++) if (reads[j] >= c) (this.extReaders[map[reads[j]]] ??= new Set()).add(base + i);
    }
    return map;
  }

  /** Every formula, flag and gate of a new instance evaluates in the next propagation. */
  private activate(T: Graph, map: number[]) {
    for (let i = 0; i < T.count; i++) {
      if (!T.formula[i]) continue;
      const id = map[i];
      if (this.loading && T.kind[i] === NUMBER && this.stored[this.slot[id]] !== undefined) this.initialHeld[id] = true;
      this.forcedAt[id] = this.revision;
      this.enqueue(id);
    }
  }

  /** A fresh item instance of an array with its supplied source (R4); it is not yet live. */
  private createItem(array: number, value: unknown): number {
    const T = this.tmpl[array].template[this.local[array]]!;
    const map = this.instantiate(T, this.inst[array], array, this.depth[array] + 1);
    this.installInitial(map[0], value);
    this.activate(T, map);
    return map[0];
  }

  /** End an item instance and the instances it owns: it leaves with its sources (MODEL line 86). */
  private retire(item: number) {
    const map = this.inst[item];
    const T = this.tmpl[item];
    for (let i = 0; i < T.count; i++) {
      const id = map[i];
      if (this.kind[id] === ARRAY) for (const sub of this.items[id]!) this.retire(sub);
      this.live[id] = false;
      this.solved[id] = undefined;
      if (T.formula[i]) for (const k of T.reads[i]) if (k >= T.count) this.extReaders[map[k]]!.delete(id);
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
  private installInitial(id: number, value: unknown) {
    const kind = this.kind[id];
    this.stored[this.slot[id]] = value;
    if (kind === NUMBER) return;
    if (kind === ARRAY) {
      // A non-array source is rejected and admits no items (MODEL line 110).
      if (!Array.isArray(value)) return;
      const list = this.items[id]!;
      for (let i = 0; i < value.length; i++) list.push(this.createItem(id, value[i]));
      return;
    }
    // A non-object at an object field is rejected and admits the same children as an absent source (line 110).
    const record = isRecord(value) ? value : undefined;
    const T = this.tmpl[id];
    const m = this.inst[id];
    for (const child of T.children[this.local[id]]) this.installInitial(m[child], record?.[T.key[child]]);
  }

  /** A container's output (R5): live children's outputs; an empty container child is omitted (`omitEmpty`). */
  private build(id: number): unknown {
    if (this.kind[id] === ARRAY) {
      const list = this.items[id]!;
      const out = new Array(list.length);
      for (let i = 0; i < list.length; i++) {
        const v = this.solved[list[i]];
        out[i] = v !== undefined ? v : placeholder(this.kind[list[i]]);
      }
      return out;
    }
    const T = this.tmpl[id];
    const m = this.inst[id];
    const out: Record<string, unknown> = {};
    const children = T.children[this.local[id]];
    for (let i = 0; i < children.length; i++) {
      const child = m[children[i]];
      const value = this.solved[child];
      if (value === undefined) continue;
      if (this.kind[child] === OBJECT ? isEmptyObject(value) : this.kind[child] === ARRAY && (value as unknown[]).length === 0) continue;
      out[T.key[children[i]]] = value;
    }
    return out;
  }

  /** Set a live number field's read value; a value `same` as the current one changes nothing. */
  private setLeaf(id: number, value: unknown) {
    if (same(this.solved[id], value)) return;
    this.solved[id] = value;
    this.markChanged(id);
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
   * it makes every live derived descendant stale. An array aligns its items by index (R4).
   */
  private install(id: number, value: unknown, whole: boolean) {
    const T = this.tmpl[id];
    const l = this.local[id];
    const kind = this.kind[id];
    const at = this.slot[id];
    if (value !== undefined) this.supplied.add(at);
    if (kind === NUMBER) {
      if (whole && T.formula[l]) {
        // The written value becomes the held source; the stale rule then decides the value (MODEL line 337).
        if (value !== undefined && !same(this.stored[at], value)) this.stored[at] = value;
        if (this.live[id]) {
          this.forcedAt[id] = this.revision;
          this.enqueue(id);
        }
        return;
      }
      if (!same(this.stored[at], value)) this.stored[at] = value;
      if (this.live[id]) this.setLeaf(id, readNumber(this.stored[at]));
      return;
    }
    if (kind === ARRAY) {
      this.stored[at] = value;
      const list = this.items[id]!;
      const next = Array.isArray(value) ? value : EMPTY_LIST;
      let extent = false;
      while (list.length > next.length) {
        this.retire(list.pop()!);
        extent = true;
      }
      for (let i = 0; i < list.length; i++) this.install(list[i], next[i], true);
      for (let i = list.length; i < next.length; i++) {
        const item = this.createItem(id, next[i]);
        list.push(item);
        this.relive(item);
        extent = true;
      }
      if (extent) this.markChanged(id);
      return;
    }
    // The address slot takes the value as written; a non-object names none of the descendants (line 280).
    this.stored[at] = value;
    const record = isRecord(value) ? value : EMPTY;
    const m = this.inst[id];
    for (const [name, list] of T.childByKey[l]!) {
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
    const T = this.tmpl[id];
    const l = this.local[id];
    const m = this.inst[id];
    const up = this.parent[id];
    let on = up < 0 || this.live[up];
    if (on) {
      const own = T.ownGate[l];
      if (own >= 0 && this.solved[m[own]] !== true) on = false;
      const gates = T.branchGates[l];
      if (on && gates !== null) {
        on = false;
        for (let i = 0; i < gates.length; i++) if (this.solved[m[gates[i]]] === true) on = true;
      }
    }
    if (on === this.live[id]) return;
    this.live[id] = on;
    const kind = this.kind[id];
    if (on) {
      this.appearedAt[id] = this.operation;
      this.appeared.push(id);
      this.admit(id);
    }
    if (kind === NUMBER) {
      if (!on) this.setLeaf(id, undefined);
      else if (T.formula[l]) {
        this.forcedAt[id] = this.revision;
        this.enqueue(id);
      } else this.setLeaf(id, readNumber(this.stored[this.slot[id]]));
      return;
    }
    if (!on) this.solved[id] = undefined;
    this.markChanged(id);
    if (kind === ARRAY) {
      for (const item of this.items[id]!) this.relive(item);
      return;
    }
    const children = T.children[l];
    for (let i = 0; i < children.length; i++) this.relive(m[children[i]]);
  }

  /**
   * Admission of an instance at its address (MODEL line 84): a different node type than the slot's holder is the
   * departure without retention of the old instance and the entry of a fresh one, which takes only the portion
   * this operation supplied, else nothing.
   */
  private admit(id: number) {
    const at = this.slot[id];
    const held = this.holder[at];
    this.holder[at] = this.kind[id];
    if (held < 0 || held === this.kind[id]) return;
    const up = this.parent[id];
    const mu = this.inst[up];
    const list = this.tmpl[up].childByKey[this.local[up]]!.get(this.tmpl[id].key[this.local[id]])!;
    for (const other of list) if (mu[other] !== id) this.discardBelow(mu[other], false);
    this.discardBelow(id, true);
  }

  /** Clear the slots under an occurrence (and its own when `self`), keeping what this operation supplied. */
  private discardBelow(id: number, self: boolean) {
    const at = this.slot[id];
    if (self && !this.supplied.has(at)) this.stored[at] = undefined;
    if (this.kind[id] !== OBJECT) return;
    const T = this.tmpl[id];
    const m = this.inst[id];
    const children = T.children[this.local[id]];
    for (let i = 0; i < children.length; i++) {
      const child = m[children[i]];
      this.holder[this.slot[child]] = -1;
      this.discardBelow(child, true);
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
      if (kind === NUMBER && !this.live[d]) continue;
      const T = this.tmpl[d];
      const l = this.local[d];
      const m = this.inst[d];
      const reads = T.reads[l];
      let stale = this.forcedAt[d] === rev;
      for (let i = 0; i < reads.length; i++) if (this.changedAt[m[reads[i]]] > this.verifiedAt[d]) stale = true;
      if (!stale) continue;
      this.verifiedAt[d] = rev;
      const view = T.view;
      for (let i = 0; i < reads.length; i++) view[reads[i]] = this.solved[m[reads[i]]];
      if (kind === NUMBER) {
        // MODEL `derived` (lines 202-208): value = f(c) when stale, stored as the held value; a throwing expression
        // keeps the held value. A load-protected initial value is held (line 391).
        const at = this.slot[d];
        if (!(this.loading && this.initialHeld[d])) {
          try {
            const value = T.formula[l]!(view);
            if (!same(value, this.stored[at])) this.stored[at] = value;
          } catch {
            this.throws++;
            continue;
          }
        }
        this.setLeaf(d, readNumber(this.stored[at]));
        continue;
      }
      let result: boolean;
      try {
        result = !!T.formula[l]!(view);
      } catch {
        this.throws++;
        result = false;
      }
      if (result === this.solved[d]) continue;
      this.solved[d] = result;
      this.changedAt[d] = rev;
      if (kind === FLAG) this.markChanged(d);
      else for (const field of T.gated[l]) this.relive(m[field]);
    }
  }

  /**
   * Solve, then the defaults reaction: one appeared, live, empty field with a default per step, in declaration
   * order, each step installed as a write and solved before the next is chosen (MODEL Defaults, one at a time).
   */
  private settle() {
    this.propagate();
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
        if (this.tmpl[id].defaults[this.local[id]] !== undefined && this.live[id] && this.markedAt[id] !== op &&
            this.appearedAt[id] === op && readNumber(this.stored[this.slot[id]]) === undefined) break;
        cursor++;
      }
      if (cursor === appeared.length) break;
      const pick = appeared[cursor++];
      this.markedAt[pick] = op;
      this.revision++;
      this.install(pick, this.tmpl[pick].defaults[this.local[pick]], false);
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
        (buckets[this.depth[up]] ??= []).push(up);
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
      if (bucket === undefined) continue;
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
    for (let i = 0; i < notify.length; i++) {
      const id = notify[i];
      const flag = this.kind[id] === FLAG;
      if (!flag) this.published[id] = this.solved[id];
      const list = this.listeners[flag ? this.inst[id][this.tmpl[id].owner[this.local[id]]] : id];
      if (list) for (let j = 0; j < list.length; j++) list[j]();
    }
  }

  /** One operation: install, settle, rebuild changed ancestors, publish. An equal whole write is dropped. */
  write(id: number, value: unknown) {
    const whole = this.kind[id] !== NUMBER;
    if (whole && deepSame(value, this.solved[id])) return;
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.install(id, value, whole);
    this.settle();
    this.commit();
  }

  /** One operation: install the changed context keys some expression reads, then settle as a write. */
  setContext(context: Readonly<Record<string, unknown>>) {
    this.operation++;
    const rev = ++this.revision;
    this.changed.length = 0;
    this.supplied.clear();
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
  }

  /** One operation (R4): a fresh item instance enters the list at `index`; the other items keep theirs. */
  insert(array: number, index: number, value: unknown): ProbeNode {
    if (this.kind[array] !== ARRAY) unsupported('insert on a non-array');
    const list = this.items[array]!;
    if (!(index >= 0 && index <= list.length)) unsupported(`insert index ${index}`);
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    const id = this.createItem(array, value);
    list.splice(index, 0, id);
    this.markChanged(array);
    this.relive(id);
    this.settle();
    this.commit();
    return this.node(id);
  }

  /** One operation (R4): the item instance at `index` ends with everything it owns. */
  remove(array: number, index: number) {
    if (this.kind[array] !== ARRAY) unsupported('remove on a non-array');
    const list = this.items[array]!;
    if (!(index >= 0 && index < list.length)) unsupported(`remove index ${index}`);
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.retire(list.splice(index, 1)[0]);
    this.markChanged(array);
    this.settle();
    this.commit();
  }
}

/** The placeholder of an absent item output (MODEL line 140): null for a leaf, {} or [] for a container. */
function placeholder(kind: number): unknown {
  return kind === OBJECT ? {} : kind === ARRAY ? [] : null;
}

const EMPTY_LIST: readonly unknown[] = Object.freeze([]);

