import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';

import { describeBlueprint } from '../../../src/core/engine/processes/calculate/processes/blueprintInput/index.ts';
import {
  createPropagationEngine,
} from '../../../src/core/engine/processes/calculate/processes/prepare/utils/createPropagationEngine';

const surface = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(surface + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(surface + '/mountFieldNode.ts');
const services = { disableAutomaticWrites: false, unsetOnInactive: false, resolvers: [] };
const string = { type: 'string' };
const number = { type: 'number' };
const boolean = { type: 'boolean' };
const object = (properties) => ({ type: 'object', properties });
const array = (items) => ({ type: 'array', items });
const group = (active, properties) => ({ controls: { active }, properties });

function open(schema, value, guard) {
  const { runtime } = buildFieldNodeTree({ jsonSchema: schema, validationMode: 0 });
  const engine = createPropagationEngine(describeBlueprint(runtime.blueprint), { initialData: value, context: {}, guard });
  assert.ok(!('unsupported' in engine), 'BR4 witness must take the contract path');
  const mount = engine.operate({ kind: 'load', scope: 'mount', value }, services);
  return { engine, mount };
}

const write = (engine, segments, value) => engine.operate({
  kind: 'write', mode: 'replace', target: { segments }, value, origin: 'call',
}, services);

const child = (engine, parent, segment) => engine.read(parent).childRefs.find((ref) => engine.read(ref).segments.at(-1) === segment);
const verb = (engine, segments, verb) => engine.operate({ kind: 'array', target: { segments }, verb }, services);

const folded = object({ a: boolean, b: boolean, list: {
  type: 'array',
  allOf: [
    { controls: { active: '../a' }, items: string },
    { controls: { active: '../b' }, items: number },
  ],
} });
const { engine: moved } = open(folded, { a: false, b: true, list: [7] });
const list = child(moved, moved.rootRef, 'list');
const held = child(moved, list, 0);
const inserted = verb(moved, ['list'], { kind: 'insert', index: 0, value: 8 });
assert.deepEqual(inserted.relocations.map(({ ref }) => ref), [held], 'The later item fold relocates its live ref');
assert.equal(child(moved, list, 1), held);
assert.deepEqual(moved.read(list).childRefs.map((ref) => [moved.read(ref).segments.at(-1), moved.read(ref).value]), [[0, 8], [1, 7]]);
verb(moved, ['list'], { kind: 'update', index: 1, value: 9 });
assert.deepEqual(moved.rootOutput.list, [8, 9]);
assert.equal(moved.readOriginal(held), 7, 'The continuing member carries its load original');

const conflictingItem = object({ a: boolean, b: boolean, list: {
  type: 'array',
  allOf: [
    { controls: { active: '../a' }, items: array(number) },
    { controls: { active: '../b' }, items: object({ x: number }) },
  ],
} });
const { engine: split } = open(conflictingItem, { a: true, b: true, list: [{ x: 1 }] });
const misfit = split.read(child(split, child(split, split.rootRef, 'list'), 0));
assert.deepEqual([misfit.source, misfit.isMisfit, misfit.value], [{}, true, []], 'A rejected object leaves its declared child in the split source');

const nullable = { ...object({ on: boolean }), allOf: [
  group('./on', { list: array(number) }),
  group('!./on', { list: array({ type: ['number', 'null'] }) }),
] };
const root = buildFieldNodeTree({ jsonSchema: nullable, defaultValue: { on: true, list: [2] }, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
mountFieldNode(root, undefined, undefined, { deferValidation: true });
const item = root.find('/list/0');
root.find('/on').setValue(false);
assert.equal(root.find('/list/0'), item);
assert.equal(item.isNullable, true, 'The held record reads its current nullable facet');

const literal = { ...object({ mode: string, x: { const: 'a', enum: [] } }), allOf: [
  { properties: { x: number } }, group('./mode === "on"', { x: { title: 'Overlay' } }),
] };
const faults = [];
const conflict = buildFieldNodeTree({
  jsonSchema: literal, defaultValue: { mode: 'off', x: 1 }, validationMode: 0,
  errorReporter: { hasConsumer: () => true, report: (report) => faults.push(report.code) },
});

  assert.ok(conflict.runtime.settlementState, 'prepared native engine');
assert.throws(() => mountFieldNode(conflict, undefined, undefined, { deferValidation: true }), /Active declarations conflict at \/x/);
assert.throws(() => conflict.find('/mode').setValue('on'), /Active declarations conflict at \/x/);
assert.equal(faults.filter((code) => code === 'SCHEMA_FORM_ERROR.SHARED_NODE_CONFLICT').length, 2);

const order = object({
  a: { ...object({ open: boolean }), allOf: [
    group('./open', { shared: array(number) }),
    group('./open', { shared: string }),
  ] },
  z: { ...object({ tag: string }), if: { properties: { tag: { const: 'go' } }, required: ['tag'] }, then: { properties: { next: string } } },
});
const { engine: ordered } = open(order, { a: { open: false }, z: { tag: 'off' } }, (_input, value) => {
  if (value.tag === 'go') throw new Error('guard');
  return false;
});
const reports = write(ordered, [], { a: { open: true }, z: { tag: 'go' } }).reports;
assert.deepEqual(reports.map(({ kind }) => kind), ['typeConflict', 'failure'], 'The conflict declaration precedes the guard');

console.log('BR4 relocation, split source, selected nullable facet and ordered diagnostics passed.');
