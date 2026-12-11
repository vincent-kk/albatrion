import re
p='/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/p5/entries.mts'
s=open(p).read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    assert n==count, (old[:80], n)
    s=s.replace(old,new)
rep("""/** Closes one core operation: the occurrences it changed, none when the core ran no operation. */
function finishOperation(state: CoreState, before: number): readonly number[] | null {
  const { form } = state;
  if (form.operation === before) return EMPTY_IDS;
  if (form.error) return null;
  return changedOccurrences(state);
}""","""/**
 * Closes one core operation: the occurrences it changed, none when the core ran no operation. After a budget error the
 * core committed the checkpoint MODEL 345 selects, so its changes are published like any other (with the report).
 */
function finishOperation(state: CoreState, before: number): readonly number[] {
  const { form } = state;
  if (form.operation === before) return EMPTY_IDS;
  return changedOccurrences(state);
}""")
rep("""/**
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
  // Probe 6d (operation.ts:637-654): the surviving declaration failures precede the budget report.
  recordOperationReports(delivery, [...declarationReports(state), { kind: 'budget', phase: 'solve', failure: { kind: 'loop', iterations: SETTLEMENT_BUDGET }, participants }], [], (instance: number) => form.live[instance] ? [instance] : undefined);
  stagePublication(delivery);
  throwUnclaimedOperationFailures(delivery);
}""","""/**
 * The reports of one operation: the surviving declaration failures, then (MODEL 345 "The error is reported either
 * way") one BUDGET_EXCEEDED failure naming the exhausted loop's members as participants with their derived
 * declarations (recordOperationReports.ts:74-103, phase `solve`, failure `loop` charged the settlement budget
 * settlementBudget.ts:6; operation.ts:637-654 orders the declaration failures first).
 */
function operationReports(state: CoreState): any[] {
  const { form, compiled } = state;
  const reports = declarationReports(state);
  if (!form.error) return reports;
  const g: any = compiled.graph;
  const participants = (form.error as string[]).map((path) => {
    const id = g.byPointer.get(path)?.[0];
    return { path, schemaPath: id === undefined ? '' : compiled.derivedSchemaPath[id] ?? '' };
  });
  return [...reports, { kind: 'budget', phase: 'solve', failure: { kind: 'loop', iterations: SETTLEMENT_BUDGET }, participants }];
}""")
s, k = re.subn(r"\n  if \(changed === null\) return reportBudget\([^\n]*\);", "", s)
print('heads', k)
assert k == 5
rep("""  const reports = declarationReports(state);
  // Probe 6d: a form with resetInteraction""","""  const reports = operationReports(state);
  // Probe 6d: a form with resetInteraction""")
assert 'reportBudget' not in s
open(p,'w').write(s)
print('ok')
