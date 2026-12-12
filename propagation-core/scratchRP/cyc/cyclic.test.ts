// Unit RP: the product's report for a cyclic value through push, insert and update (MODEL 65), read on either arm.
import { it } from 'vitest';
import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type { FormErrorRecord } from '@/schema-form/errors';
import { dispatchInsert } from '@/schema-form/core/engine/write/utils/entry/dispatchInsert';
import { dispatchPush } from '@/schema-form/core/engine/write/utils/entry/dispatchPush';
import { dispatchSetValue } from '@/schema-form/core/engine/write/utils/entry/dispatchSetValue';
import { dispatchUpdate } from '@/schema-form/core/engine/write/utils/entry/dispatchUpdate';
it('cyclic verbs', () => {
  const records: FormErrorRecord[] = [];
  const cyc: any = { a: 1 }; cyc.self = cyc;
  const { root } = createDispatchTree({ type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } }, undefined, undefined, { hasConsumer: () => true, report: (r) => records.push(r) });
  dispatchSetValue(root, [{ a: 1 }]);
  const out: unknown[] = [];
  out.push(['push', dispatchPush(root, cyc), JSON.stringify(root.__value__)]);
  out.push(['insert', dispatchInsert(root, 0, cyc), JSON.stringify(root.__value__)]);
  out.push(['update', JSON.stringify(dispatchUpdate(root, 0, cyc)), JSON.stringify(root.__value__)]);
  console.log('CYC', JSON.stringify(out), JSON.stringify(records.map((r) => [r.code, r.path])));
});
