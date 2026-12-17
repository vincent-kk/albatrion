import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const src = join(packageRoot, 'src/core');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');
const ref = { $ref: '#/$defs/L' };
const baseline = { type: 'object', $defs: { L: { type: 'array', items: ref } } };
const expectedPath = '/L' + '/0'.repeat(512);
const chain = (depth) => {
  let value = [];
  for (let index = 1; index < depth; index++) value = [value];
  return value;
};
const code = 'SCHEMA_FORM_ERROR.RECURSIVE_SHAPE_DIVERGED';

for (const origin of ['load', 'write', 'default', 'inject']) {
  for (const depth of [512, 513]) {
    const value = chain(depth);
    const schema = { ...baseline, properties: {
      L: { ...ref, ...(origin === 'default' && { default: value }) },
      kick: { type: 'number', ...(origin === 'inject' && { controls: {
        injectTo: (v) => v === 1 ? { '../L': value } : undefined,
      } }) },
    } };
    const reports: any[] = [];
    const root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: { kick: 0, ...(origin === 'load' && { L: value }) },
      validationMode: 0, validator: createTestValidator(), errorReporter: { hasConsumer: () => true, report: (report) => reports.push(report) },
    });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
    const mount = () => mountFieldNode(root, undefined, undefined, { deferValidation: true });
    const supplyOnMount = origin === 'load' || origin === 'default';
    if (!supplyOnMount) mount();
    const supply = supplyOnMount ? mount : () => origin === 'write' ? root.find('/L').setValue(value) : root.find('/kick').setValue(1);
    if (depth === 513) {
      const source = origin === 'default' ? { sourcePath: '/L', schemaPath: '#/properties/L/default' } :
        origin === 'inject' ? { sourcePath: '/kick', schemaPath: '#/properties/kick/controls/injectTo' } : {};
      assert.throws(supply, { code });
      assert.deepEqual(reports.map(({ details }) => details), [{ path: expectedPath, ...source }]);
    } else supply();
    let extent = 0;
    let laidOut = 0;
    let field = root.find('/L');
    let actual = field.value;
    while (Array.isArray(actual)) { extent++; actual = actual[0]; }
    while (field?.isActive) { laidOut++; field = field.children?.[0]; }
    assert.equal(extent, 512, origin + ' admitted value');
    assert.equal(laidOut, 512, origin + ' admitted layout');
    root.find('/kick').setValue(2);
    assert.equal(reports.length, depth === 513 ? 1 : 0, origin + ' retained prefix');
    console.log(JSON.stringify({ origin, depth, extent, laidOut, reports: reports.length }));
  }
}
