import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';

import { describeBlueprint } from '../../../src/core/engine/processes/calculate/processes/blueprintInput/index.ts';
import {
  createPropagationEngine,
} from '../../../src/core/engine/processes/calculate/processes/prepare/utils/createPropagationEngine';

const surface = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(surface + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(surface + '/mountFieldNode.ts');
const string = { type: 'string' };
const number = { type: 'number' };
const boolean = { type: 'boolean' };
const services = { disableAutomaticWrites: false, unsetOnInactive: false, resolvers: [] };

function open(jsonSchema, initial) {
  const root = buildFieldNodeTree({ jsonSchema, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  const engine = createPropagationEngine(describeBlueprint(root.runtime.blueprint), { initialData: undefined, context: {} });
  assert.ok(!('unsupported' in engine));
  engine.operate({ kind: 'load', scope: 'mount', value: initial }, services);
  return engine;
}

function find(engine, name) {
  return engine.read(engine.rootRef).childRefs.find((ref) => engine.read(ref).segments[0] === name);
}

function write(engine, name, value) {
  return engine.operate({ kind: 'write', mode: 'replace', target: { segments: [name] }, value, origin: 'call' }, services);
}

const discriminator = {
  type: 'object', controls: { discriminator: 'mode' }, properties: { mode: string },
  oneOf: [
    { properties: { mode: { const: 's' }, value: string } },
    { properties: { mode: { const: 'n' }, value: { ...number, default: 7 } } },
  ],
};
const switched = open(discriminator, { mode: 's', value: '3' });
const old = find(switched, 'value');
assert.ok(old !== undefined, 'The initially selected discriminator branch owns the value field');
assert.deepEqual(switched.read(old).kinds, ['string']);
const transition = write(switched, 'mode', 'n');
const current = find(switched, 'value');
assert.notEqual(current, old);
assert.deepEqual(transition.departures.map(({ ref }) => ref), [old]);
assert.deepEqual(transition.arrivals, [current]);
assert.equal(switched.read(old), undefined);
assert.deepEqual(switched.read(current).kinds, ['number']);
assert.equal(switched.read(current).value, 7);
// The original belongs to the membership slot: a type replacement keeps the loaded '3' (judge change JC1).
assert.equal(switched.readOriginal(current), '3');

const facet = {
  type: 'object',
  properties: { mode: string, edit: number, value: string },
  allOf: [
    { controls: { active: './mode === "a"' }, properties: { value: { ...string, title: 'A' } } },
    { controls: { active: './mode === "b"' }, properties: { value: { ...string, title: 'B' } } },
  ],
};
const same = open(facet, { mode: 'a', value: 'kept' });
const retained = find(same, 'value');
const first = same.read(retained).selections;
const second = write(same, 'mode', 'b');
assert.deepEqual(second.departures, []);
assert.deepEqual(second.arrivals, []);
assert.equal(find(same, 'value'), retained);
assert.equal(same.read(retained).value, 'kept');
assert.notEqual(same.read(retained).selections, first);
write(same, 'mode', 'a');
assert.equal(same.read(retained).selections, first);
write(same, 'edit', 2);
assert.equal(same.read(retained).selections, first);

const narrowed = open({
  type: 'object', properties: { enabled: boolean, value: { type: ['string', 'null'] } },
  allOf: [{ controls: { active: './enabled' }, properties: { value: { type: 'null' } } }],
}, { enabled: false, value: 'held' });
const narrowedRef = find(narrowed, 'value');
const narrowing = write(narrowed, 'enabled', true);
assert.deepEqual(narrowing.departures, []);
assert.deepEqual(narrowing.arrivals, []);
assert.equal(find(narrowed, 'value'), narrowedRef);
assert.deepEqual(narrowed.read(narrowedRef).kinds, ['null']);
assert.equal(narrowed.read(narrowedRef).value, undefined);
write(narrowed, 'enabled', false);
assert.equal(narrowed.read(narrowedRef).value, 'held');

const gated = {
  type: 'object', properties: { enabled: boolean },
  oneOf: [
    { controls: { active: './enabled' }, properties: { a: string } },
    { controls: { active: './enabled' }, properties: { b: string } },
  ],
};
const gatedEngine = open(gated, { enabled: true });
assert.deepEqual(gatedEngine.read(gatedEngine.rootRef).activeGatedBranches, [{ schemaPath: '#/oneOf', branches: [0, 1] }]);
const warnings = [];
const root = buildFieldNodeTree({
  jsonSchema: gated, defaultValue: { enabled: true }, validationMode: 0,
  errorReporter: { hasConsumer: () => true, report: (record) => warnings.push(record) },
});

  assert.ok(root.runtime.settlementState, 'prepared native engine');
mountFieldNode(root, undefined, undefined, { deferValidation: true });
root.find('/enabled').setValue(false);
root.find('/enabled').setValue(true);
const branchWarnings = warnings.filter((warning) => warning.code === 'SCHEMA_FORM_WARNING.MULTIPLE_GATED_BRANCHES_ACTIVE');
assert.equal(branchWarnings.length, 1);
assert.deepEqual(branchWarnings[0].details?.branches, [0, 1]);

const waiting = open({
  type: 'object', properties: { value: string, mode: { ...string, default: 'ready' } },
  allOf: [{ controls: { active: './mode === "ready"' }, properties: { value: { ...string, default: 'branch' } } }],
}, {});
assert.equal(waiting.read(find(waiting, 'value')).value, 'branch');

const protectedLoad = open({
  type: 'object', properties: { value: string, mode: { ...string, default: 'ready' } },
  allOf: [{ controls: { active: './mode === "ready"' }, properties: { value: { ...string, controls: { derived: '"formula"' } } } }],
}, { value: 'loaded' });
assert.equal(protectedLoad.read(find(protectedLoad, 'value')).value, 'loaded');

const repeated = open({
  type: 'object', properties: {
    mode: string,
    rows: {
      type: 'array',
      allOf: [
        { controls: { active: '../mode === "s"' }, items: string },
        { controls: { active: '../mode === "n"' }, items: number },
      ],
    },
  },
}, { mode: 's', rows: ['3', '4'] });
const rows = find(repeated, 'rows');
const firstItems = repeated.read(rows).childRefs;
const repeatSwitch = write(repeated, 'mode', 'n');
assert.deepEqual(repeatSwitch.departures.map(({ ref }) => ref), firstItems);
const nextItems = repeated.read(rows).childRefs;
assert.deepEqual(repeatSwitch.arrivals, nextItems);
assert.deepEqual(nextItems.map((ref) => repeated.read(ref).segments), [['rows', 0], ['rows', 1]]);
assert.deepEqual(nextItems.map((ref) => repeated.read(ref).kinds), [['number'], ['number']]);
assert.deepEqual(repeated.rootOutput, { mode: 'n', rows: [null, null] });

const arrayTwin = open({
  type: 'object', properties: { mode: string },
  allOf: [
    { controls: { active: './mode === "a"' }, properties: { value: { type: 'array', items: string } } },
    { controls: { active: './mode === "s"' }, properties: { value: string } },
  ],
}, { mode: 'a', value: ['old'] });
const arrayRef = find(arrayTwin, 'value');
const arrayItems = arrayTwin.read(arrayRef).childRefs;
const dropped = write(arrayTwin, 'mode', 's');
assert.deepEqual(dropped.departures.map(({ ref }) => ref), [arrayRef, ...arrayItems]);
assert.equal(arrayTwin.read(arrayItems[0]), undefined);
write(arrayTwin, 'mode', 'a');
assert.deepEqual(arrayTwin.read(find(arrayTwin, 'value')).childRefs, []);
write(arrayTwin, 'mode', 's');
arrayTwin.operate({ kind: 'write', mode: 'merge', target: { segments: [] }, value: { mode: 'a', value: ['new'] }, origin: 'call' }, services);
assert.deepEqual(arrayTwin.rootOutput, { mode: 'a', value: ['new'] });

console.log('B4 discriminator lifetimes, canonical selection identity and V18 warning passed.');
