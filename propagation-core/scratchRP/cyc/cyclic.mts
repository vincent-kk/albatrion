// Unit RP: the product's report for a cyclic value through push, insert and update (MODEL 65), read on either arm.

import { createDispatchTree } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/fixtures/createDispatchTree.ts';
import type { FormErrorRecord } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/errors.ts';
import { dispatchInsert } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/write/utils/entry/dispatchInsert.ts';
import { dispatchPush } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/write/utils/entry/dispatchPush.ts';
import { dispatchSetValue } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/write/utils/entry/dispatchSetValue.ts';
import { dispatchUpdate } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/write/utils/entry/dispatchUpdate.ts';
{
  const records: FormErrorRecord[] = [];
  const cyc: any = { a: 1 }; cyc.self = cyc;
  const { root } = createDispatchTree({ type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } }, undefined, undefined, { hasConsumer: () => true, report: (r) => records.push(r) });
  dispatchSetValue(root, [{ a: 1 }]);
  const out: unknown[] = [];
  out.push(['push', dispatchPush(root, cyc), JSON.stringify(root.__value__)]);
  out.push(['insert', dispatchInsert(root, 0, cyc), JSON.stringify(root.__value__)]);
  out.push(['update', JSON.stringify(dispatchUpdate(root, 0, cyc)), JSON.stringify(root.__value__)]);
  console.log('CYC', JSON.stringify(out), JSON.stringify(records.map((r) => [r.code, r.path])));
}
