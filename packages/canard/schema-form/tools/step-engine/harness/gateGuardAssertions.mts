import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';

import { describeBlueprint } from '../../../src/core/engine/processes/calculate/processes/blueprintInput/index.ts';
import {
  createPropagationEngine,
} from '../../../src/core/engine/processes/calculate/processes/prepare/utils/createPropagationEngine';

const core = packageRoot + '/src/core';
const { buildFieldNodeTree } = await import(core + '/surface/utils/binding/buildFieldNodeTree.ts');
const string = { type: 'string' };
const services = { disableAutomaticWrites: false, unsetOnInactive: false, resolvers: [] };
const schema = {
  type: 'object',
  properties: { tag: string, unrelated: string },
  if: { properties: { tag: { const: 'then' } }, required: ['tag'] },
  then: { properties: { first: { ...string, default: 'T' } } },
  else: { properties: { second: { ...string, default: 'E' } } },
};
const cause = new Error('validator failure');
const calls = [];
const guard = (_gate, value) => {
  calls.push(value);
  if (value.tag === 'throw') throw cause;
  if (value.tag === 'unknown') return undefined;
  return value.tag === 'then';
};

function open(jsonSchema, initialData, decide) {
  const { runtime } = buildFieldNodeTree({ jsonSchema, validationMode: 0 });
  const engine = createPropagationEngine(describeBlueprint(runtime.blueprint), { initialData, context: {}, guard: decide });
  assert.ok(!('unsupported' in engine), 'The test must run on the contract path');
  engine.operate({ kind: 'load', scope: 'mount', value: initialData }, services);
  return engine;
}

function field(engine, name) {
  return engine.read(engine.rootRef).childRefs.find((ref) => engine.read(ref).segments[0] === name);
}

function write(engine, value, unsetOnInactive = false) {
  return engine.operate({ kind: 'write', mode: 'replace', target: { segments: ['tag'] }, value, origin: 'call' }, { ...services, unsetOnInactive });
}

const engine = open(schema, { tag: 'then', first: 'loaded' }, guard);
assert.deepEqual(calls, [{ tag: 'then' }]);
assert.deepEqual(engine.rootOutput, { tag: 'then', first: 'loaded' });
const first = field(engine, 'first');
const changed = write(engine, 'else');
const second = field(engine, 'second');
assert.deepEqual(changed.departures.map(({ ref }) => ref), [first]);
assert.deepEqual(changed.arrivals, [second]);
assert.deepEqual(engine.rootOutput, { tag: 'else', second: 'E' });
assert.deepEqual(engine.readInactiveEntries(engine.rootRef).map(({ path, value }) => [path, value]),
  [['/first', 'loaded']]);

const undecided = write(engine, 'unknown', true);
assert.deepEqual(undecided.departures.map(({ ref }) => ref), [second]);
assert.deepEqual(undecided.arrivals, []);
assert.deepEqual(engine.rootOutput, { tag: 'unknown' });
assert.deepEqual(engine.readInactiveEntries(engine.rootRef).map(({ path, value }) => [path, value]),
  [['/first', 'loaded']], 'The new setting clears only the second departure');

write(engine, 'then');
const failed = write(engine, 'throw');
assert.deepEqual(failed.arrivals, []);
assert.deepEqual(engine.rootOutput, { tag: 'throw' });
assert.equal(failed.reports.length, 1);
assert.equal(failed.reports[0].subject, 'guard');
assert.equal(failed.reports[0].cause, cause);
assert.equal(failed.reports[0].schemaPath, '#/if');
assert.equal(failed.reports[0].host.path, '');
const repeatedFailure = engine.operate({
  kind: 'write', mode: 'replace', target: { segments: ['unrelated'] }, value: 'new', origin: 'call',
}, services);
assert.equal(repeatedFailure.reports.length, 1);
assert.equal(repeatedFailure.reports[0].cause, cause);
assert.equal(write(engine, 'then').reports.length, 0);
assert.equal(engine.rootOutput.first, 'loaded');

const noService = open(schema, { tag: 'then' }, undefined);
assert.deepEqual(noService.rootOutput, { tag: 'then' });

const hostViews = [];
const hostGuard = open({
  type: 'object',
  properties: { group: { type: 'object', properties: {
    tag: string,
    derived: { ...string, controls: { derived: '"calculated"' } },
    hidden: { ...string, controls: { active: 'false' } },
  }, if: { minProperties: 1 }, then: { title: 'selected' } } },
}, { group: { tag: 'go', hidden: 'stored' } }, (_gate, value) => { hostViews.push(value); return true; });
assert.deepEqual(hostGuard.rootOutput, { group: { tag: 'go', derived: 'calculated' } });
assert.deepEqual(hostViews.at(-1), { tag: 'go', derived: 'calculated' });

const extra = open({
  type: 'object',
  if: { properties: { tag: { const: 'then' } }, required: ['tag'] },
  then: { properties: { first: { ...string, default: 'T' } } },
}, { tag: 'then' }, guard);
assert.deepEqual(extra.rootOutput, { first: 'T', tag: 'then' });
extra.operate({ kind: 'write', mode: 'replace', target: extra.rootRef, value: { tag: 'else' }, origin: 'call' }, services);
assert.deepEqual(extra.rootOutput, { tag: 'else' });

const rawViews = [];
const stored = open({
  type: 'object',
  properties: { group: {
    type: 'object',
    properties: {
      tag: string,
      derived: { ...string, controls: { derived: '"calculated"' } },
      hidden: { ...string, controls: { active: 'false' } },
    },
    if: { minProperties: 1 },
    then: { type: 'object', title: 'raw' },
  } },
}, { group: { tag: 'go', hidden: 'stored' } }, (_gate, value) => { rawViews.push(value); return true; });
assert.ok(rawViews.some((value) => value?.hidden === 'stored'));
assert.ok(rawViews.every((value) => value?.derived === undefined));
stored.operate({
  kind: 'write', mode: 'replace', target: { segments: ['group', 'tag'] }, value: 'stop', origin: 'call',
}, services);
assert.deepEqual(rawViews.at(-1), { tag: 'stop', hidden: 'stored' });

const mixed = open({
  type: 'object',
  properties: { tag: string, mode: string },
  controls: { discriminator: 'mode' },
  oneOf: [
    { properties: { mode: { const: 'a' } }, if: schema.if, then: schema.then },
    { properties: { mode: { const: 'b' } }, if: schema.if, else: schema.else },
  ],
}, { tag: 'then', mode: 'a' }, guard);
assert.deepEqual(mixed.rootOutput, { tag: 'then', mode: 'a', first: 'T' });
mixed.operate({
  kind: 'write', mode: 'replace', target: { segments: ['mode'] }, value: 'b', origin: 'call',
}, services);
assert.deepEqual(mixed.rootOutput, { tag: 'then', mode: 'b' });
write(mixed, 'else');
assert.deepEqual(mixed.rootOutput, { tag: 'else', mode: 'b', second: 'E' });

const protectedLoad = open({
  type: 'object',
  properties: { tag: { ...string, default: 'then' }, first: string },
  if: schema.if,
  then: { properties: { first: { ...string, controls: { derived: '"computed"' } } } },
}, { first: 'initial' }, guard);
assert.deepEqual(protectedLoad.rootOutput, { tag: 'then', first: 'initial' });

console.log('gateGuardAssertions: pass');
