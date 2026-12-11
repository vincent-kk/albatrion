# R2 (MODEL 274, 278): a merge write is one step of ordered writes to the named declared descendants.
p='/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/engine.ts'
s=open(p).read()
old="""    if (writes.length === 0) return;
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.watermark = this.stored.length;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    try {
      this.manual = manual;
      for (const [target, v] of writes) this.installAt(target, v, this.kind[target] !== LEAF);"""
assert s.count(old)==1
s=s.replace(old,"""    this.runWrites(writes, manual);
  }

  /**
   * R2 (MODEL 278, 274): a merge at `id` writes the keys the patch names only. A patch that is not a plain object
   * replaces the value; otherwise each named key overlays its declared child field by the same rule (recursing into an
   * object field, writing a value field; `undefined` removes the key). The writes form one step in key order, each
   * dropped when equal to the working value and not misfit (MODEL 276). A named key without a declared field (data
   * with no field reading) is not implemented here and throws "unsupported".
   */
  merge(id: number, patch: unknown, manual = false) {
    this.refusedInput = isCyclic(patch, []);
    if (this.refusedInput) return;
    if (!isRecord(patch) || this.kind[id] !== OBJECT) return this.write(id, isRecord(patch) ? withoutUndefined(patch) : patch, manual);
    const writes: [number, unknown][] = [];
    const walk = (at: number, part: Record<string, unknown>) => {
      const T = this.tmpl[at];
      const m = this.inst[at];
      for (const key of Object.keys(part)) {
        const ids = T.childByKey[this.local[at]]?.get(key);
        if (!ids) unsupported(`merge into a key without a field (${key})`);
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
  private runWrites(writes: [number, unknown][], manual: boolean) {
    if (writes.length === 0) return;
    this.operation++;
    this.revision++;
    this.changed.length = 0;
    this.supplied.clear();
    this.error = null;
    this.journal.length = 0;
    this.watermark = this.stored.length;
    this.journaling = this.graph.hasLoop || this.graph.hasGate || this.graph.hasInject;
    try {
      this.manual = manual;
      for (const [target, v] of writes) this.installAt(target, v, this.kind[target] !== LEAF);""",1)
old="""/** R1 (MODEL 65): whether a recognized container"""
s=s.replace(old,"""/** R2 (MODEL 278): a plain-object patch over an absent or non-object base: its keys without those supplied as `undefined`. */
function withoutUndefined(v: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v)) if (v[k] !== undefined) out[k] = isRecord(v[k]) ? withoutUndefined(v[k] as Record<string, unknown>) : v[k];
  return out;
}

"""+old,1)
open(p,'w').write(s)
p='/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/p5/entries.mts'
s=open(p).read()
old="""  if (isMergeWrite(option)) throw new Error('unsupported: merge write');
  const id = state.occurrenceOf.get(node);
  if (id === undefined) throw new Error('unsupported: write to an unbound record');
  const value = typeof input === 'function' ? (input as (v: unknown) => unknown)(node.__value__) : input;
  const before = beginOperation(state);
  state.form.write(id, value);"""
assert old in s
s=s.replace(old,"""  const id = state.occurrenceOf.get(node);
  if (id === undefined) throw new Error('unsupported: write to an unbound record');
  const value = typeof input === 'function' ? (input as (v: unknown) => unknown)(node.__value__) : input;
  const before = beginOperation(state);
  // R2 (MODEL 278): a merge writes the keys its patch names only (Form.merge).
  if (isMergeWrite(option)) state.form.merge(id, value);
  else state.form.write(id, value);""",1)
open(p,'w').write(s)
print('ok')
