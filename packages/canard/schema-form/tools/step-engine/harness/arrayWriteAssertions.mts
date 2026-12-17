import { packageRoot } from '../paths.mjs';
import assert from 'node:assert/strict';

const { applyAction } = await import(packageRoot + '/src/core/engine/__tests__/differential-probe/engine/applyAction.ts');
const { step } = await import(packageRoot + '/src/core/engine/__tests__/step-reference/step.ts');
const surface = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(surface + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(surface + '/mountFieldNode.ts');

const object = (properties: Record<string, unknown>) => ({ type: 'object', properties });
const array = (items: unknown) => ({ type: 'array', items });
const names = object({ name: { type: 'string', default: '' } });
const amounts = object({ amount: { type: 'number' } });
const clearName = { name: undefined };
const clearAmount = { amount: undefined };
const unread = { amount: { z: 1 } };
const arrayNames = object({ rows: array(names) });
const arrayAmounts = object({ rows: array(amounts) });
const objectNames = object({ row: names });
const objectAmounts = object({ row: amounts });

const cases = [
  ['53 array write', arrayNames, { rows: [{}] }, { path: '/rows', value: [clearName] }, '/rows/0/name', undefined, 'callerReplace'],
  ['66 item update', arrayAmounts, { rows: [unread] }, { kind: 'updateItem', path: '/rows', index: 0, value: clearAmount }, '/rows/0/amount', undefined, true],
  ['53 object twin', objectNames, { row: {} }, { path: '/row', value: clearName }, '/row/name', undefined, 'callerReplace'],
  ['66 object twin', objectAmounts, { row: unread }, { path: '/row', value: clearAmount }, '/row/amount', undefined, true],
  ['root write', arrayNames, { rows: [{}] }, { path: '', value: { rows: [clearName] } }, '/rows/0/name', undefined, 'callerReplace'],
  ['array write through merge', arrayNames, { rows: [{}] }, { path: '', value: { rows: [clearName] }, merge: true }, '/rows/0/name', undefined, 'callerPartial'],
  ['object merge', objectAmounts, { row: unread }, { path: '', value: { row: clearAmount }, merge: true }, '/row/amount', undefined, true],
  ['insert fresh item', arrayNames, { rows: [] }, { kind: 'insert', path: '/rows', index: 0, value: clearName }, '/rows/0/name', '', false],
  ['push fresh item', arrayNames, { rows: [] }, { kind: 'push', path: '/rows', value: clearName }, '/rows/0/name', '', false],
] as const;

for (const [name, schema, initial, write, path, expected, delivery] of cases) {
  const loaded = step(schema, undefined, { kind: 'load', value: initial });
  const reference = step(schema, loaded.state, write).readings.get(path);
  assert.ok(reference?.isLive, name);
  assert.deepEqual([reference.value, reference.keptSource, Boolean(reference.isMisfit)], [expected, expected, false], name);

  const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: initial, validationMode: 0 });
  mountFieldNode(root);
  const seen: any[] = [];
  if (delivery) root.find(path).subscribe((event: unknown) => seen.push(event));
  applyAction(root, write);
  const field = root.find(path);
  assert.ok(field?.isActive, name);
  assert.deepEqual([field.value, field.source, field.isMisfit], [expected, expected, false], name);
  if (delivery) assert.equal(seen.length, 1, name);
  if (typeof delivery === 'string') assert.equal(seen[0].options[4].source, delivery, name);
}

console.log(`arrayWriteAssertions: ${cases.length} cases`);
