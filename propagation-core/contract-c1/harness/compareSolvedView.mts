// The comparison of item 4: for every live field of a collected view, the reference selector over the contract
// input, fed with the present engine's gate decisions at that field, against the engine's own reading
// (FieldReading.selectedDeclarationIds, types, hasTypeConflict, effectiveSchema.typeConflictDeclaration,
// typeConflictSchemaPath, strategy; built at settle/solve/utils/view/collectSolvedView.ts:271-299 and 323-326).
import { describeBlueprint, describeSchema, readDeclarationIds, readGate } from '../../settle/blueprintInput/index.ts';
import { selectContributions } from '../../settle/blueprintInput/__tests__/fixtures/selectContributions.ts';

import { appendSegment } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/helpers/jsonPointer/utils/appendSegment.ts';

// The engine's own pointer formatting (wildcard and operator names are percent-encoded).
const toPointer = (segments: readonly (string | number)[]) => segments.reduce<string>(appendSegment, '');

const childrenOf = (edge: any, segment: string | number): any[] => {
  const layout = edge.layout();
  if (typeof segment === 'string') return layout.properties.filter((child: any) => child.name === segment);
  return layout.prefix[segment] ?? layout.items ?? [];
};

const sameList = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const sameSet = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v) => b.includes(v));

export function compareSolvedView(blueprint: any, fields: any, decisions: ReadonlyMap<string, boolean | undefined> | undefined): void {
  const state = (globalThis as any).__c1;
  if (!state) return;
  state.solves++;
  state.forms.add(blueprint);
  let form: any;
  try {
    form = describeBlueprint(blueprint);
  } catch (error) {
    state.record({ cause: 'builder', message: String((error as Error)?.message ?? error) }, blueprint);
    return;
  }
  const cache = new Map<string, any>();
  const gateValueAt = (segments: readonly (string | number)[]) => (gate: any) => {
    const source = readGate(gate);
    const host = segments.slice(0, segments.length - gate.host.climbSteps);
    if (gate.host.group !== undefined) host.push(gate.host.group);
    const keys = gate.perTarget ? [toPointer(segments), undefined] : [undefined];
    for (const target of keys) {
      const key = JSON.stringify([source.kind, source.schemaPath, toPointer(host), target]);
      if (decisions?.has(key)) return decisions.get(key);
    }
    state.undecided++;
    return undefined;
  };
  const at = (segments: readonly (string | number)[]): any => {
    const key = JSON.stringify(segments);
    const held = cache.get(key);
    if (held) return held;
    let candidates: any[];
    if (segments.length === 0) candidates = [{ edge: form.root, isAdmitted: true }];
    else {
      const parent = at(segments.slice(0, -1));
      const segment = segments[segments.length - 1];
      candidates = parent.candidates.flatMap((candidate: any, index: number) =>
        childrenOf(candidate.edge, segment).map((edge: any) => ({ edge, isAdmitted: parent.selection.liveCandidates[index] })));
    }
    if (candidates.length === 0) throw Object.assign(new Error('no candidate edge'), { cause: 'address' });
    const result = { candidates, selection: selectContributions(form, candidates, gateValueAt(segments)) };
    cache.set(key, result);
    return result;
  };
  for (const reading of fields.values()) {
    state.fieldsCompared++;
    const pointer = toPointer(reading.path);
    let selection: any;
    let candidateCount = 0;
    try {
      const result = at(reading.path);
      selection = result.selection;
      candidateCount = result.candidates.length;
      if (candidateCount > 1) state.multiCandidate++;
      if (selection.hasTypeConflict) state.conflicts++;
    } catch (error) {
      state.record({ cause: (error as any)?.cause === 'address' ? 'address' : 'harness', pointer, message: String((error as Error)?.message ?? error), stack: String((error as Error)?.stack ?? '').split('\n').slice(0, 4).join(' | ') }, blueprint);
      continue;
    }
    const ids = readDeclarationIds(selection.selections);
    const engineIds = reading.selectedDeclarationIds ?? [];
    const conflictId = selection.conflict ? readDeclarationIds([selection.conflict])[0] : undefined;
    const engine = {
      ids: engineIds, kinds: reading.types, hasTypeConflict: reading.hasTypeConflict === true,
      conflict: reading.effectiveSchema?.typeConflictDeclaration, conflictPath: reading.typeConflictSchemaPath, strategy: reading.strategy,
    };
    const reference = {
      ids, kinds: selection.kinds, hasTypeConflict: selection.hasTypeConflict, conflict: conflictId,
      conflictPath: selection.conflict?.schemaPath, strategy: selection.strategy, live: selection.liveCandidates.includes(true), candidates: candidateCount,
    };
    const causes: string[] = [];
    if (!reference.live) causes.push('liveness');
    if (!sameList(ids, engineIds)) causes.push(sameSet(ids, engineIds) ? 'idsOrder' : 'ids');
    if (!sameList(selection.kinds, reading.types)) causes.push(sameSet(selection.kinds, reading.types) ? 'kindsOrder' : 'kinds');
    if (engine.hasTypeConflict !== reference.hasTypeConflict) causes.push('conflict');
    else if (engine.conflict !== conflictId && engine.hasTypeConflict) causes.push('conflictDeclaration');
    if (engine.strategy !== reference.strategy) causes.push('strategy');
    if (causes.length === 0) {
      try {
        compareSchema(state, selection, reading, pointer, blueprint);
      } catch (error) {
        state.recordSchema({ pointer, message: "harness: " + String((error as Error)?.message ?? error) }, blueprint);
      }
      continue;
    }
    state.record({ cause: causes.join('+'), pointer, engine, reference }, blueprint);
  }
}

const contentOf = (value: unknown) => {
  const open: unknown[] = [];
  return JSON.stringify(value, function (this: unknown, _key, inner) {
    if (typeof inner === "function") return `[function ${inner.name}]`;
    if (typeof inner === "bigint") return `[bigint ${inner}]`;
    if (typeof inner !== "object" || inner === null) return inner;
    while (open.length && open[open.length - 1] !== this) open.pop();
    if (open.includes(inner)) return "[cycle]";
    open.push(inner);
    return inner;
  });
};

/** Extra, outside item 4's table: describeSchema's content against the engine's effective schema, on agreeing fields. */
function compareSchema(state: any, selection: any, reading: any, pointer: string, blueprint: any): void {
  if (!reading.effectiveSchema) return;
  state.schemaCompared++;
  let described: any;
  try {
    described = describeSchema({
      edge: selection.anchor, ...(selection.typedEdge && { typedEdge: selection.typedEdge }), selections: selection.selections,
      kinds: selection.kinds, hasTypeConflict: selection.hasTypeConflict, ...(selection.conflict && { conflict: selection.conflict }),
    });
  } catch (error) {
    state.recordSchema({ pointer, message: String((error as Error)?.message ?? error) }, blueprint);
    return;
  }
  const engine = contentOf(reading.effectiveSchema.schema);
  const reference = contentOf(described.schema);
  if (engine !== reference) state.recordSchema({ pointer, engine: engine.slice(0, 600), reference: reference.slice(0, 600) }, blueprint);
}
