import { it } from 'vitest';
import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
const n = { type: 'number' };
const go = (l: string, more: any, v: any, f: ((r: any) => void)[]) => { const r: any = nodeFromJSONSchema({ jsonSchema: { type: 'object', properties: { x: n, d: { ...n, controls: { derived: '(../m ?? 0) + 1' } }, ...more.p }, ...more.r } as any, defaultValue: v }); const o = [JSON.stringify(r.outputValue)]; for (const g of f) { g(r); o.push(JSON.stringify(r.outputValue)); } process.stdout.write('@@' + l + ' ' + o.join(' -> ') + '\n'); };
const M = 1 << 1; void M;
import { SetValueOption } from '@/schema-form/core';
it('p', () => { for (const [name, more] of [['plain', {}], ['gated', { p: { g: { ...n, controls: { active: '../x === 9' } } } }]] as const) {
  go(name + ' merge remove', more, { x: 1, m: 5 }, [(r) => r.setValue({ m: undefined }, SetValueOption.Merge)]);
  go(name + ' overwrite without', more, { x: 1, m: 5 }, [(r) => r.setValue({ x: 1 })]);
  go(name + ' merge other then remove', more, { x: 1, m: 5, k: 1 }, [(r) => r.setValue({ k: 2 }, SetValueOption.Merge), (r) => r.setValue({ m: undefined }, SetValueOption.Merge)]);
  go(name + ' merge change', more, { x: 1, m: 5 }, [(r) => r.setValue({ m: 7 }, SetValueOption.Merge)]);
  go(name + ' overwrite change', more, { x: 1, m: 5 }, [(r) => r.setValue({ m: 7 })]);
} });
