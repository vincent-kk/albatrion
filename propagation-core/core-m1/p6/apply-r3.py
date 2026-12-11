# R3 (edge; product code, not a MODEL rule): a context operation publishes the new form context on the runtime even
# when no record changed: the product's solved state carries the form context (settle/types/solvedState.ts:33-34),
# so a changed context is a new published solution and publishRecordOutcome.ts:138 sets runtime.context.
p='/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/p5/entries.mts'
s=open(p).read()
old="""  state.form.setContext({ '@': context });
  const changed = finishOperation(state, before);"""
assert old in s
s=s.replace(old,"""  state.form.setContext({ '@': context });
  const changed = finishOperation(state, before);
  // R3: publishRecordOutcome.ts:138 with solvedState.ts:33-34: the runtime holds the new context after the operation.
  root.runtime.context = context;""",1)
open(p,'w').write(s)
print('ok')
