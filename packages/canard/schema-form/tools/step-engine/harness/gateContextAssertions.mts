import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';

import { compareGate } from '../core-m1/p5/trace-gate-compare.mts';

const src = packageRoot + '/src/core';
const ref = src + '/engine/__tests__/step-reference';
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');
const { ajvConditionProvider } = await import(ref + '/ajvConditionProvider.ts');
const { readReferenceInactiveSources } = await import(ref + '/readReferenceInactiveSources.ts');
const { step } = await import(ref + '/step.ts');
const { FormWarningCode } = await import(packageRoot + '/src/errors/index.ts');

const switches = { conditionProvider: ajvConditionProvider() };
const string = { type: 'string' };
const gate = { active: '@.enabled === true' };
const member = { ...string, controls: gate };
const object = (properties, extra = {}) => ({ type: 'object', properties, ...extra });
const context = (enabled, extra = {}) => ({ kind: 'context', value: { enabled, ...extra } });

function compare(label, root, reference) {
  const listing = [...readReferenceInactiveSources(reference.readings)];
  compareGate(root, reference.readings, listing, (key, path, actual, expected) => {
    assert.deepEqual(actual, expected, `${label} ${path} ${key}`);
  });
  assert.equal(root.isActive, reference.readings.get('')?.isLive ?? false, label);
}

function scene(label, schema, initial, enabled) {
  const reports = [];
  const root = buildFieldNodeTree({
    jsonSchema: schema, defaultValue: initial, context: { enabled }, validationMode: 0,
    validator: createTestValidator(),
    errorReporter: { hasConsumer: () => true, report: (record) => reports.push(record) },
  });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  let reference = step(schema, undefined, { kind: 'load', value: initial, context: { enabled } }, switches);
  compare(label, root, reference);
  return {
    root, reports, engine: root.runtime.settlementState.engine,
    reference: () => reference.readings,
    advance(operation) {
      applyAction(root, operation);
      reference = step(schema, reference.state, operation, switches);
      compare(label, root, reference);
    },
  };
}

const ka1 = scene('KA1', object({ x: member }), {}, false);
assert.equal(ka1.root.find('/x'), null);
ka1.advance(context(true));
const x = ka1.root.find('/x');
assert.ok(x?.isActive);
const xRef = ka1.engine.read(ka1.engine.rootRef).childRefs[0];
const xInstance = ka1.reference().get('/x').instance;
ka1.advance(context(true, { unused: 1 }));
assert.equal(ka1.engine.read(ka1.engine.rootRef).childRefs[0], xRef);
assert.equal(ka1.reference().get('/x').instance, xInstance);
assert.strictEqual(ka1.root.find('/x'), x);

const kd8 = scene('KD8', object({}, { oneOf: [
  { controls: { active: '@.enabled === true || @.left === true' }, properties: { x: { ...string, default: 'X' } } },
  { controls: gate, properties: { y: { ...string, default: 'Y' } } },
] }), {}, false);
const gatedWarnings = () => kd8.reports.filter(({ code }) => code === FormWarningCode.MultipleGatedBranchesActive);
kd8.advance(context(true));
assert.equal(gatedWarnings().length, 1);
kd8.advance(context(false));
kd8.advance(context(true));
assert.equal(gatedWarnings().length, 1);

const kl2 = scene('KL2', object({ x: string }, { controls: gate }), { x: 'data' }, true);
const rootRef = kl2.engine.rootRef;
const rootInstance = kl2.reference().get('').instance;
const child = kl2.root.find('/x');
kl2.advance(context(false));
assert.equal(kl2.engine.read(rootRef), undefined);
assert.equal(child.isActive, false);
kl2.advance(context(true));
assert.notEqual(kl2.engine.rootRef, rootRef);
assert.notEqual(kl2.reference().get('').instance, rootInstance);
assert.notStrictEqual(kl2.root.find('/x'), child);

const ko1 = scene('KO1', object({ x: member, y: member }), {}, false);
ko1.advance({ path: '', merge: true, value: { y: 'B' } });
ko1.advance({ path: '', merge: true, value: { x: 'A' } });
assert.deepEqual(ko1.root.inactiveValues, [{ path: '/x', value: 'A' }, { path: '/y', value: 'B' }]);

const ko2 = scene("KO2", object({
  t: { ...string, default: "o" },
}, {
  if: { properties: { t: { const: "o" } }, required: ["t"] },
  then: { properties: { v: object({ a: { ...member, default: "D" } }), w: member } },
  else: { properties: { v: string, w: member } },
}), { t: "o", v: { a: "x" }, w: "W" }, true);
ko2.advance({ kind: 'load', value: { w: 'W' } });
ko2.advance(context(false));
assert.deepEqual(ko2.root.inactiveValues, [{ path: '/v/a', value: 'D' }, { path: '/w', value: 'W' }]);
console.log('KA1, KD8, KL2, KO1, KO2, and unchanged gate decision: reference parity');
