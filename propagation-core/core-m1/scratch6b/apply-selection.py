# Probe 6b: facets per selection (effective schema, selected declarations, required names) for addresses whose
# declarations are gated differently (was the `gateFacets` refusal).
p = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-6b/p5/compileBlueprint.mts'
s = open(p).read()

def rep(old, new):
    global s
    assert old in s, old[:80]
    s = s.replace(old, new)

rep("""    // MODEL 99-100: a gated declaration supplies facets only while selected. Facets that differ by selection need a
    // bundle per selection, not built here: an address whose declarations are not all gated alike keeps a name.
    const gatesKey = (d: any) => d.gates.map((x: any) => x.schemaPath).join('|');
    if (own.some((d: any) => d.gates.length) && own.some((d: any) => gatesKey(d) !== gatesKey(own[0])))
      unsupported(`gate facets at ${pointer || '/'}`);""",
"""    // MODEL 99-100: a gated declaration supplies facets only while selected. Where the declarations of an address are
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
    }""")

rep("""    bundles[id] = bundle;""", """    bundles[id] = bundle;
    if (isMixed) selectors[id] = { decls: own, gates: [], cache: new Map(), template, key };""")

rep("""  const admissions: [number, string, any[][]][] = [];""", """  const admissions: [number, string, any[][]][] = [];
  const selectors: (Selector | undefined)[] = [];""")

rep("""  for (const [id, pointer, lists] of admissions) {
    const branch: number[] = [];
    for (const list of lists) {
      const parts = list.map((gate: any) => gateOf(gate, pointer));
      let occ = parts[0];
      if (parts.length > 1) {
        const key = `and\\u0000${parts.join(',')}`;
        occ = gateAt.get(key) ?? newGate(pointer, id, (view: unknown[]) => parts.every((x: number) => view[x] === true), [...new Set(parts)] as number[]);
        gateAt.set(key, occ);
      }
      if (!branch.includes(occ)) branch.push(occ);
    }""", """  const conjunction = (list: any[], pointer: string, id: number): number => {
    const parts = list.map((gate: any) => gateOf(gate, pointer));
    if (parts.length === 1) return parts[0];
    const key = `and\\u0000${parts.join(',')}`;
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
    }""")

rep("""  const compiled = { graph: g as Graph, bundles, slotOwner, contextSlot, fieldCount, paths: [], contexts: [] };""",
    """  const compiled = { graph: g as Graph, bundles, slotOwner, contextSlot, fieldCount, paths: [], contexts: [], selectors, options };""")

rep("""export interface Compiled {""", """/** Probe 6b: the declarations of an address gated differently, their gate occurrences (-1: ungated) and bundles by selection. */
export interface Selector { decls: any[]; gates: number[]; cache: Map<string, Bundle>; template: any; key: string }

export interface Compiled {
  selectors: (Selector | undefined)[];
  options: any;""")

rep("""const unsupported = (m: string): never => {""", """/** Probe 6b: the selection of an address under the solved gates, as a key of '1' (selected) and '0' per declaration. */
export function selectionKey(c: Compiled, id: number, solved: unknown[]): string | undefined {
  const sel = c.selectors[id];
  if (!sel) return undefined;
  let key = '';
  for (const x of sel.gates) key += x < 0 || solved[x] === true ? '1' : '0';
  return key;
}

/**
 * Probe 6b: the bundle of an address under its current selection (MODEL 99-100: only selected contributions supply
 * facets): the Blueprint's facet selection and merge over the selected declarations (selectFacetDeclarations,
 * mergeEffectiveSchema), the static parts kept (compileBlueprint refuses a gated declaration that changes them).
 */
export function selectionBundle(c: Compiled, id: number, solved: unknown[]): Bundle {
  const sel = c.selectors[id];
  const base = c.bundles[id];
  if (!sel) return base;
  const key = selectionKey(c, id, solved)!;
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
export function requiredUnder(c: Compiled, id: number, solved: unknown[]): boolean {
  const g: any = c.graph;
  const up = g.parent[id];
  if (up < 0 || !c.selectors[up]) return c.bundles[id].isRequired;
  const pb = selectionBundle(c, up, solved);
  const req = pb.effectiveSchema.schema?.required;
  return pb.strategy === 'branch' && Array.isArray(req) && req.includes(g.key[id]);
}

const unsupported = (m: string): never => {""")
open(p, 'w').write(s)

p = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-6b/p5/entries.mts'
s = open(p).read()
rep("""import { compileBlueprint, counters, type Compiled } from './compileBlueprint.mts';""",
    """import { compileBlueprint, counters, selectionBundle, selectionKey, requiredUnder, type Compiled } from './compileBlueprint.mts';""")
rep("""    const b = compiled.bundles[id];
    const v = form.published[id];""", """    // Probe 6b: an address gated differently publishes the facets of its current selection.
    const b = compiled.selectors[id] ? selectionBundle(compiled, id, form.solved) : compiled.bundles[id];
    const v = form.published[id];""")
rep("""    this.isRequired = b.isRequired ? true : undefined;""",
    """    this.isRequired = (compiled.selectors[compiled.graph.parent[id]] ? requiredUnder(compiled, id, form.solved) : b.isRequired) ? true : undefined;""")
rep("""  // Probe 6b: a field whose liveness flipped in this operation""", """  // Probe 6b: an address whose selection changed is published with its children (their required marks).
  if (compiled.selectors.length) for (let id = 0; id < compiled.fieldCount; id++) {
    if (!compiled.selectors[id]) continue;
    const key = selectionKey(compiled, id, form.solved);
    if (key === state.selection[id]) continue;
    state.selection[id] = key;
    if (form.live[id] && seen[id] !== op) { seen[id] = op; out.push(id); }
    for (const c of g.children[id]) if (form.live[c] && seen[c] !== op) { seen[c] = op; out.push(c); }
  }
  // Probe 6b: a field whose liveness flipped in this operation""")
rep("""  /** Probe 6b: the load data of the last load""", """  /** Probe 6b: the last published selection key of each address gated differently. */
  selection: (string | undefined)[];
  /** Probe 6b: the load data of the last load""")
rep("""inactivePrev: new Map(), loadSnapshot: value,""", """inactivePrev: new Map(), loadSnapshot: value, selection: [],""")
rep("""  runtime.settlementState = state;
  runtime.refuseSettlementCallbackWrite = () => false;
  return state;""", """  for (let id = 0; id < compiled.fieldCount; id++) if (compiled.selectors[id]) state.selection[id] = selectionKey(compiled, id, form.solved);
  runtime.settlementState = state;
  runtime.refuseSettlementCallbackWrite = () => false;
  return state;""")
open(p, 'w').write(s)
print('ok')
