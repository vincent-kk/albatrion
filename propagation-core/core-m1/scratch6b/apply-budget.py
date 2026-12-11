# Probe 6b item 2: budget error reporting (owner's decision: a failed operation changes nothing and reports).
p = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-6b/p5/entries.mts'
s = open(p).read()

def rep(old, new, count=1):
    global s
    assert s.count(old) == count, (s.count(old), old[:80])
    s = s.replace(old, new)

rep("""function finishOperation(state: CoreState, before: number): readonly number[] {
  const { form } = state;
  if (form.operation === before) return EMPTY_IDS;
  if (form.error) throw new Error('unsupported: budget error in the slice');
  return changedOccurrences(state);
}""", """function finishOperation(state: CoreState, before: number): readonly number[] | null {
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
  recordOperationReports(delivery, [{ kind: 'budget', phase: 'solve', failure: { kind: 'loop', iterations: SETTLEMENT_BUDGET }, participants }], [], () => undefined);
  stagePublication(delivery);
  throwUnclaimedOperationFailures(delivery);
}""")
rep("""const { throwUnclaimedOperationFailures }""", """const { SETTLEMENT_BUDGET } = await import(`${E}/settle/utils/budget/settlementBudget.ts`);
const { throwUnclaimedOperationFailures }""")
rep("""  const changed = finishOperation(state, before);
  if (kind === FieldNodeWriteKind.Input) recordInputEmission(node, value, lifetime);""", """  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, node, kind);
  if (kind === FieldNodeWriteKind.Input) recordInputEmission(node, value, lifetime);""")
rep("""  state.form.setContext({ '@': context });
  const changed = finishOperation(state, before);""", """  state.form.setContext({ '@': context });
  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, root, FieldNodeWriteKind.Automatic);""")
rep("""  state.form.resetSubtree(id);
  const changed = finishOperation(state, before);""", """  state.form.resetSubtree(id);
  const changed = finishOperation(state, before);
  if (changed === null) return reportBudget(state, node, FieldNodeWriteKind.Load);""")
open(p, 'w').write(s)

p = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-6b/p5/compileBlueprint.mts'
s = open(p).read()
rep("""      bundles[host].derivedDeclaration = e.declarationId;""", """      bundles[host].derivedDeclaration = e.declarationId;
      derivedSchemaPath[host] = e.schemaPath;""")
rep("""  const selectors: (Selector | undefined)[] = [];""", """  const selectors: (Selector | undefined)[] = [];
  const derivedSchemaPath: string[] = [];""")
rep("""paths: [], contexts: [], selectors, options };""", """paths: [], contexts: [], selectors, options, derivedSchemaPath };""")
rep("""  selectors: (Selector | undefined)[];
  options: any;""", """  selectors: (Selector | undefined)[];
  options: any;
  /** Item 2: the authored location of each derived declaration by occurrence (budget participants). */
  derivedSchemaPath: string[];""")
open(p, 'w').write(s)
print('ok')
