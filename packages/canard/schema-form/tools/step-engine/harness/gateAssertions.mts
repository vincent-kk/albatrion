import { isRefusal } from '../judge/readRefusal.mts';
import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import {
  createPropagationEngine,
} from '../../../src/core/engine/processes/calculate/processes/prepare/utils/createPropagationEngine';
import { describeBlueprint } from '../../../src/core/engine/processes/calculate/processes/blueprintInput/index.ts';
import { settleFieldNodeItems } from '../../../src/core/engine/processes/calculate/processes/translate/index.ts';

const source = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(source + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(source + '/mountFieldNode.ts');

const boolean = { type: 'boolean' };
const string = { type: 'string' };
const member = {
  type: 'object', properties: {
    enabled: boolean,
    x: { ...string, controls: { active: '!../enabled' } },
    held: { ...string, controls: { unsetOnInactive: false } },
  },
};

function schema(replacement, extra = {}) {
  return {
    type: 'object', properties: {
      open: boolean, tick: boolean,
      v: { type: 'array', items: member, controls: { active: '/open', inactiveValue: replacement } },
      ...extra,
    },
  };
}

function form(jsonSchema, defaultValue) {
  const root = buildFieldNodeTree({ jsonSchema, defaultValue, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  return root;
}

const fresh = form(schema([{ enabled: true, x: 'X', held: 'DROP' }]), { open: true, tick: false, v: [] });
fresh.find('/open').setValue(false);
const closed = fresh.inactiveValues;
assert.deepEqual(closed, [{ path: '/v', value: [{ enabled: true, x: 'X' }] }]);
fresh.find('/tick').setValue(true);
assert.strictEqual(fresh.inactiveValues, closed);
fresh.find('/open').setValue(true);
const opened = fresh.inactiveValues;
assert.deepEqual(opened, [{ path: '/v/0/x', value: 'X' }]);
const array = fresh.find('/v');
const row = fresh.find('/v/0');
assert.strictEqual(array.inactiveValues[0], opened[0]);
assert.strictEqual(row.inactiveValues[0], opened[0]);
const rowList = row.inactiveValues;
fresh.find('/tick').setValue(false);
assert.strictEqual(fresh.inactiveValues, opened);
assert.strictEqual(row.inactiveValues, rowList);
assert.equal(row.defaultValue, undefined);
row.setValue({ enabled: true, x: undefined });
assert.deepEqual(fresh.inactiveValues, []);
fresh.find('/v/0/enabled').setValue(false);
assert.equal(fresh.find('/v/0/x').value, undefined);

const initial = { enabled: true, x: 'OLD', held: 'KEEP' };
const survivor = form(schema([{ enabled: true, x: 'DROP', held: 'DROP', extra: { label: 'kept' } }]), {
  open: true, v: [initial, { enabled: false, x: 'CUT', held: 'CUT' }],
});
survivor.find('/open').setValue(false);
assert.deepEqual(survivor.inactiveValues, [{ path: '/v', value: [{ ...initial, extra: { label: 'kept' } }] }]);
assert.throws(() => {
  survivor.inactiveValues[0].value[0].extra.label = 'consumer edit';
}, TypeError);
survivor.find('/open').setValue(true);
assert.deepEqual(survivor.find('/v/0').outputValue.extra, { label: 'kept' });
assert.equal(survivor.find('/v/1'), null);
assert.deepEqual(survivor.find('/v/0').defaultValue, initial);
survivor.find('/v/0').resetSubtree();
assert.deepEqual(survivor.inactiveValues, [{ path: '/v/0/x', value: 'OLD' }]);

assert.throws(() => buildFieldNodeTree({
  jsonSchema: schema([{ enabled: true }], { extra: { ...string, controls: { injectTo: () => ({}) } } }),
  validationMode: 0,
}), isRefusal('controls.injectTo'));
assert.throws(() => buildFieldNodeTree({
  jsonSchema: schema([{ enabled: true }], { extra: { ...string, controls: { derived: '/v/0/x' } } }),
  validationMode: 0,
}), isRefusal('position-gated-chain'));

const direct = createPropagationEngine(describeBlueprint(survivor.runtime.blueprint), { initialData: undefined, context: {} });
assert.ok(!('unsupported' in direct));
const services = { disableAutomaticWrites: false, unsetOnInactive: false, resolvers: [] };
direct.operate({ kind: 'load', scope: 'mount', value: { open: true, v: [initial] } }, services);
const vRef = direct.read(direct.rootRef).childRefs.find((ref) => direct.read(ref).segments[0] === 'v');
const previous = direct.read(vRef).childRefs[0];
const outcome = direct.operate({ kind: 'load', scope: 'formReset', value: { open: false, v: [{ enabled: false }] } }, services);
assert.deepEqual(outcome.departures.find(({ ref }) => ref === previous)?.original, initial);
assert.ok(outcome.inactiveChanges.includes(direct.rootRef));

class OpaqueValue {
  valueOf() { throw new Error('gate'); }
}
const failSchema = schema([{ enabled: false }], { bomb: { type: 'object' } });
failSchema.properties.v.items = {
  ...member, properties: {
    ...member.properties,
    x: { ...string, controls: { active: '../enabled + /bomb' } },
    another: { ...string, controls: { active: '../enabled + /bomb' } },
  },
};
const failRoot = buildFieldNodeTree({ jsonSchema: failSchema, validationMode: 0 });
const failing = createPropagationEngine(describeBlueprint(failRoot.runtime.blueprint), { initialData: undefined, context: {} });
assert.ok(!('unsupported' in failing));
const diagnosed = failing.operate({ kind: 'load', scope: 'mount', value: { open: true, bomb: new OpaqueValue(), v: [{ enabled: true }, { enabled: true }] } }, services);
assert.ok(diagnosed.reports.every(({ subject }) => subject === 'gate'));
assert.deepEqual(diagnosed.reports.map(({ host }) => host.path), ['/v/0/x', '/v/1/x', '/v/0/another', '/v/1/another']);

console.log('B1 identity, explicit clear, replacement extent and original, and whole-root refusal passed.');

const { applyAction } = await import(packageRoot + '/src/core/engine/__tests__/differential-probe/engine/applyAction.ts');
const namedSchema = {
  type: 'object', properties: {
    open: boolean, g: boolean,
    v: {
      type: 'object', controls: { active: '/open' }, properties: {
        x: { ...string, controls: { active: '/g' } },
        y: string,
      },
    },
  },
};

const bothSources = form(namedSchema, { open: true, g: false, v: { x: 'A' } });
bothSources.find('/v').setValue('bad');
bothSources.find('/open').setValue(false);
assert.deepEqual(bothSources.inactiveValues, [{ path: '/v', value: { x: 'A' } }]);
bothSources.find('/open').setValue(true);
assert.deepEqual(bothSources.inactiveValues, [{ path: '/v/x', value: 'A' }]);
assert.strictEqual(bothSources.find('/v').inactiveValues[0], bothSources.inactiveValues[0]);

for (const hasExplicitClear of [false, true]) {
  const named = form(namedSchema, { open: true, g: false, v: { x: 'A', y: 'Y', old: 1 } });
  const value = hasExplicitClear ? { x: undefined, extra: 7 } : { extra: 7 };
  named.find('/v').setValue(value);
  assert.deepEqual(named.find('/v').outputValue, { extra: 7 });
  named.find('/open').setValue(false);
  const kept = hasExplicitClear ? { extra: 7 } : { x: 'A', extra: 7 };
  assert.deepEqual(named.inactiveValues, [{ path: '/v', value: kept }]);
  assert.deepEqual(Object.keys(named.inactiveValues[0].value), Object.keys(kept));
  named.find('/open').setValue(true);
  named.find('/g').setValue(true);
  assert.deepEqual(named.find('/v').outputValue, kept);
}

const loadSchema = {
  ...namedSchema, properties: {
    ...namedSchema.properties,
    v: { ...namedSchema.properties.v, controls: { active: '/open', inactiveValue: { y: 'exit' } } },
  },
};
const loaded = form(loadSchema, { open: true, g: true, v: { x: 'A' } });
applyAction(loaded, { kind: 'load', value: { open: false, g: false, v: { x: 'R', extra: 1 } } });
assert.deepEqual(loaded.inactiveValues, [{ path: '/v', value: { x: 'R', extra: 1 } }]);

const loadWithDefault = form({
  type: 'object', properties: {
    g: { ...boolean, default: false },
    source: string,
    v: { ...string, controls: { active: '/g !== false', derived: '/source' } },
  },
}, { g: true, source: 'old' });
assert.equal(loadWithDefault.find('/v').value, 'old');
applyAction(loadWithDefault, { kind: 'load', value: { source: 'new' } });
assert.equal(loadWithDefault.find('/g').value, false);
assert.equal(loadWithDefault.find('/v'), null);
assert.deepEqual(loadWithDefault.inactiveValues, []);

const mergeEmpty = form(namedSchema, { open: false, g: false, v: 'bad' });
applyAction(mergeEmpty, { path: '', value: { v: {} }, merge: true });
assert.deepEqual(mergeEmpty.inactiveValues, [{ path: '/v', value: {} }]);

const mergeExtras = form(namedSchema, { open: false, g: false, v: { x: 'A', extra: { old: 1, drop: 2 } } });
applyAction(mergeExtras, { path: '', value: { v: { extra: { next: 3, drop: undefined } } }, merge: true });
assert.deepEqual(mergeExtras.inactiveValues, [{ path: '/v', value: { x: 'A', extra: { old: 1, next: 3 } } }]);
console.log('B2 named portions, composed kept values, load departure scope, and named merge passed.');

const resolverTree = form({
  type: 'object', properties: {
    open: boolean,
    value: { ...string, controls: { active: '/open' } },
  },
}, { open: true, value: 'before' });
const leaving = resolverTree.find('/value');
const resolverCalls = [];
leaving.onInactive(() => {
  resolverCalls.push(['first', leaving.isActive]);
  return 'first';
});
leaving.onInactive(() => {
  resolverCalls.push(['last', leaving.isActive]);
  return 'last';
});
leaving.onInactive(() => undefined);
resolverTree.find('/open').setValue(false);
assert.deepEqual([resolverCalls, resolverTree.inactiveValues], [
  [['first', true], ['last', true]], [{ path: '/value', value: 'last' }],
], 'registered resolvers run while attached and retain the last defined result');

const arrayTree = form({
  type: 'object', properties: {
    open: boolean,
    list: { type: 'array', items: string, controls: { active: '/open' } },
  },
}, { open: true, list: ['a', 'b'] });
const departedList = arrayTree.find('/list');
arrayTree.find('/open').setValue(false);
const detachedInsert = settleFieldNodeItems(departedList, { kind: 'insert', index: 1, value: 'x' });
arrayTree.find('/open').setValue(true);
assert.deepEqual([detachedInsert, arrayTree.find('/list').source], [2, ['a', 'b']], 'detached insert keeps the old length and source');

const positionTree = form({
  type: 'array', items: {
    type: 'object', controls: { active: 'false' }, properties: { a: string },
  },
}, []);
positionTree.setValue([{ a: 'A' }, { a: 'C' }, { a: 'D' }]);
assert.deepEqual(positionTree.source, [{ a: 'A' }, { a: 'C' }, { a: 'D' }], 'inactive positions assemble their own sources');

const literalStarTree = form({
  type: 'object', properties: {
    open: boolean,
    '*': { ...string, controls: { active: '/open' } },
  },
}, { open: true, '*': 'kept' });
literalStarTree.find('/open').setValue(false);
assert.deepEqual(literalStarTree.inactiveValues, [{ path: '/%2A', value: 'kept' }], 'listed pointers escape literal wildcard names');
