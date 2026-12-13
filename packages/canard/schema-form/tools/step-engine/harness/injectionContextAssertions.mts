import { packageRoot } from '../paths.mjs';
import assert from 'node:assert/strict';


const source = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(source + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(source + '/mountFieldNode.ts');
const numeric = { type: 'number' };
const reports: any[] = [];
let readContext;
let root;

const jsonSchema = {
  type: 'object',
  properties: {
    first: { ...numeric, controls: { injectTo(value, context) {
      assert.deepEqual(Object.keys(context), [
        'dataPath', 'schemaPath', 'jsonSchema', 'parentValue', 'parentJSONSchema',
        'rootValue', 'rootJSONSchema', 'context',
      ]);
      assert.equal(context.schemaPath, '#/properties/first');
      if (value === 1) {
        context.rootValue.second = 99;
        context.context.nested.flag = false;
        assert.equal(context.rootValue.second, 99);
        return [['/receipt', 7]];
      }
      if (value === 2) return [['/receipt', 19], ['/missing-first', 1], ['/missing-last', 2]];
      if (value !== 3) return null;
      root.find('/quiet').setValue(90);
      root.find('/second').setValue(91);
      return [['/receipt', 92]];
    } } },
    second: { ...numeric, controls: { injectTo(value, context) {
      if (value !== 1) return null;
      assert.equal(context.parentValue.second, 1);
      assert.equal(context.context.nested.flag, true);
      assert.equal(context.rootValue.second, 1);
      readContext = context;
      return [['/receipt', 8]];
    } } },
    receipt: numeric, quiet: numeric,
  },
};
root = buildFieldNodeTree({
  jsonSchema, defaultValue: { first: 0, second: 0, quiet: 0 }, context: { nested: { flag: true } },
  validationMode: 0, errorReporter: { hasConsumer: () => true, report: (report) => reports.push(report) },
});

  assert.ok(root.runtime.settlementState, 'prepared native engine');
mountFieldNode(root, undefined, undefined, { deferValidation: true });
root.setValue({ first: 1, second: 1, quiet: 0 });
assert.equal(root.find('/receipt').value, 8);
assert.equal(readContext.rootValue.receipt, undefined);
assert.throws(() => root.find('/first').setValue(2), /Injection target missing/);
assert.equal(root.find('/receipt').value, 8);
const missing = reports.filter(({ code }) => code.endsWith('.INJECT_TARGET_MISSING'));
assert.equal(missing.length, 1);
assert.equal(missing[0].details.cause, '/missing-first');
root.find('/first').setValue(3);
assert.equal(root.find('/quiet').value, 0);
assert.equal(root.find('/second').value, 1);
assert.equal(root.find('/receipt').value, 8);
const refused = reports.filter(({ code }) => code.endsWith('.WRITE_IN_OBSERVER'));
assert.equal(refused.length, 1);
assert.equal(refused[0].path, '/quiet');

const protectedRoot = buildFieldNodeTree({
  jsonSchema: {
    type: 'object', properties: {
      start: { ...numeric, controls: { injectTo: () => [
        ['/rows/1', 6], ['/rows', [77, 99]], ['/box', { a: 9, b: 7, newExtra: 'ignored' }],
      ] } },
      rows: { type: 'array', items: numeric },
      box: { type: 'object', properties: { a: numeric, b: numeric } },
    },
  },
  defaultValue: { start: 1, rows: [10], box: { a: 3, oldExtra: 'held' } }, validationMode: 0,
});

  assert.ok(protectedRoot.runtime.settlementState, 'prepared native engine');
mountFieldNode(protectedRoot, undefined, undefined, { deferValidation: true });
assert.deepEqual(protectedRoot.outputValue, { start: 1, rows: [10], box: { a: 3, b: 7, oldExtra: 'held' } });
const generated = buildFieldNodeTree({
  jsonSchema: {
    type: 'object', properties: {
      start: { ...numeric, controls: { injectTo: () => [['/rows', [1]]] } },
      rows: { type: 'array', items: {
        ...numeric, controls: { injectTo: (value) => value === 1 ? [['', 2]] : null },
      } },
    },
  },
  defaultValue: { start: 1 }, validationMode: 0,
});

  assert.ok(generated.runtime.settlementState, 'prepared native engine');
mountFieldNode(generated, undefined, undefined, { deferValidation: true });
assert.deepEqual(generated.outputValue, { start: 1, rows: [2] });
console.log('snapshot, atomic target refusal, guarded reentry, and protected load passed');
