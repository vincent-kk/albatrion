# Probe 6b, gate.active (b): record publication for liveness flips in p5/entries.mts.
p = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-6b/p5/entries.mts'
s = open(p).read()

def rep(old, new):
    global s
    assert old in s, old[:80]
    s = s.replace(old, new)

rep("""const { sameValue } = await import(`${E}/utils/compute/sameValue.ts`);""",
    """const { sameValue } = await import(`${E}/utils/compute/sameValue.ts`);
const { reuseInactiveEntry } = await import(`${E}/settle/publish/utils/record/reuseInactiveEntry.ts`);
const { reuseInactiveList } = await import(`${E}/settle/publish/utils/record/reuseInactiveList.ts`);
const { joinPointer } = await import(`${E}/../../helpers/jsonPointer/index.ts`);""")

rep("""  conflicts: Set<number>;
}""", """  conflicts: Set<number>;
  /** Probe 6b: the inactive-value entry last published per address slot (publishInactiveRecords.ts:17-20, 56-60). */
  inactivePrev: Map<number, any>;
}""")
rep("""unpublished, conflicts: new Set(),""", """unpublished, conflicts: new Set(), inactivePrev: new Map(),""")

# changedOccurrences: fields whose liveness flipped in the operation (their published value may not change).
rep("""  // A slot touched by the operation is changed only when its stored source differs from its first-touch value.""",
    """  // Probe 6b: a field whose liveness flipped in this operation (D0 stamp `flipOp`) is published (entered, suspended).
  if (g.hasGate) for (let id = 0; id < compiled.fieldCount; id++)
    if (form.flipOp[id] === op && seen[id] !== op) { seen[id] = op; out.push(id); }
  // A slot touched by the operation is changed only when its stored source differs from its first-touch value.""")

rep("""  for (const id of changed) {
    let node = state.records[id];
    if (lap) lap('pubOther');
    const reading = readingOf(state, id);
    if (lap) lap('readings');
    if (!node) {
      const parent = state.records[g.parent[id]];
      node = createPublishedChild(parent, reading.entry, false);
      state.records[id] = node;
      state.occurrenceOf.set(node, id);
    }
    if (entered) {
      bindSelectedTemplate(node, reading.selectedTemplate, false, reading.strategy);
      delivery.enteredNodes.add(node);
    }""", """  // Probe 6b (gates): parents whose live children changed, and records created in this publication.
  let reshaped: Set<number> | undefined;
  for (const id of changed) {
    let node = state.records[id];
    if (lap) lap('pubOther');
    if (!form.live[id]) {
      // publishRecordReadings.ts:72-79: a committed field that leaves is suspended (isActive false), not retired.
      if (node && id !== 0 && runtime.suspendedRecords?.get(id) !== node) {
        node.isActive = captureFieldNodeChange(node, 'isActive', false);
        delivery.changedNodes.add(node);
        (runtime.suspendedRecords ??= new Map()).set(id, node);
        (reshaped ??= new Set()).add(g.parent[id]);
      }
      continue;
    }
    const reading = readingOf(state, id);
    if (lap) lap('readings');
    let isNew = false;
    if (!node) {
      const parent = state.records[g.parent[id]];
      node = createPublishedChild(parent, reading.entry, false);
      state.records[id] = node;
      state.occurrenceOf.set(node, id);
      isNew = true;
      if (!entered) (reshaped ??= new Set()).add(g.parent[id]).add(id);
    } else if (runtime.suspendedRecords?.get(id) === node) {
      // publishRecordReadings.ts:94-106: a suspended record returns as the same record and does not enter.
      runtime.suspendedRecords.delete(id);
      if (runtime.suspendedRecords.size === 0) runtime.suspendedRecords = undefined;
      (reshaped ??= new Set()).add(g.parent[id]);
    }
    if (entered || isNew) {
      bindSelectedTemplate(node, reading.selectedTemplate, false, reading.strategy);
      delivery.enteredNodes.add(node);
    }""")

rep("""  if (entered)
    for (const id of changed) if (g.kind[id] === OBJECT)
      publishRecordChildren(state.records[id], g.children[id].map((c: number) => state.records[c]), delivery, true);""",
    """  if (entered)
    for (const id of changed) if (g.kind[id] === OBJECT && form.live[id])
      publishRecordChildren(state.records[id], liveChildren(state, id), delivery, true);
  if (reshaped) for (const id of reshaped) if (id >= 0 && g.kind[id] === OBJECT && form.live[id] && state.records[id])
    publishRecordChildren(state.records[id], liveChildren(state, id), delivery, true);
  if (g.hasGate) publishInactiveValues(state);""")

rep("""function stateOf(root: any): CoreState {""", """/** The records of an object occurrence's live children, in declaration order (publishRecordChildren orders them). */
function liveChildren(state: CoreState, id: number): any[] {
  const g: any = state.compiled.graph;
  const out: any[] = [];
  for (const c of g.children[id]) if (state.form.live[c] && state.records[c]) out.push(state.records[c]);
  return out;
}

/**
 * Probe 6b (gates), rewrite of publishInactiveRecords.ts:30-91 for object forms: a scalar source retained at an inactive
 * field is listed, as one frozen entry shared by every record from its nearest live ancestor up to the root
 * (lines 63-71); each live record publishes its list, keeping the previous list while its entries are the same.
 */
function publishInactiveValues(state: CoreState): void {
  const { form, compiled } = state;
  const g: any = compiled.graph;
  const lists = new Map<any, any[]>();
  const next = new Map<number, any>();
  for (let id = 1; id < compiled.fieldCount; id++) {
    if (form.live[id] || g.kind[id] !== LEAF) continue;
    const slot = g.slot[id];
    const value = form.stored[slot];
    if (value === undefined) continue;
    let up = g.parent[id];
    while (up >= 0 && !form.live[up]) up = g.parent[up];
    if (up < 0) continue;
    const path = joinPointer(pathOf(g, id));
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
  for (let id = 0; id < compiled.fieldCount; id++) {
    const node = state.records[id];
    if (!node || !form.live[id]) continue;
    const list = reuseInactiveList(node.__inactiveValues__, lists.get(node) ?? EMPTY_IDS);
    if (list !== node.__inactiveValues__) node.__inactiveValues__ = list;
  }
}

function stateOf(root: any): CoreState {""")

rep("""const { Form, OBJECT, FLAG } = core as any;""", """const { Form, OBJECT, FLAG, LEAF } = core as any;""")
open(p, 'w').write(s)
print('ok')
