import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import {
  createPropagationEngine,
} from '../../../src/core/engine/processes/calculate/processes/prepare/utils/createPropagationEngine';
import { describeBlueprint } from '../../../src/core/engine/processes/calculate/processes/blueprintInput/index.ts';

const source = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(source + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(source + '/mountFieldNode.ts');
const boolean = { type: 'boolean' };
const string = { type: 'string' };
const services = { disableAutomaticWrites: false, unsetOnInactive: false, resolvers: [] };

const gatedList = {
  type: 'object', properties: {
    open: boolean, xon: boolean,
    v: { type: 'array', items: { ...string, controls: { active: '/xon' } }, controls: { active: '/open' } },
  },
};
const root = buildFieldNodeTree({ jsonSchema: gatedList, validationMode: 0 });
const engine = createPropagationEngine(describeBlueprint(root.runtime.blueprint), { initialData: undefined, context: {} });
assert.ok(!('unsupported' in engine));
engine.operate({ kind: 'load', scope: 'mount', value: { open: false, xon: false, v: ['A'] } }, services);
const arrayAddress = { segments: ['v'] };
function verb(edit) {
  const outcome = engine.operate({ kind: 'array', target: arrayAddress, verb: edit }, services);
  assert.equal(outcome.kind, 'settled', edit.kind + ' at a retained array address');
  return outcome.verbResult?.value;
}
assert.equal(verb({ kind: 'push', value: 'B' }), 2);
assert.deepEqual(engine.readInactiveEntries(engine.rootRef), [{ path: '/v', value: ['A', 'B'] }]);
assert.equal(verb({ kind: 'insert', index: 0, value: 'C' }), 3);
assert.equal(verb({ kind: 'remove', index: 1 }), 'A');
assert.equal(verb({ kind: 'update', index: 0, value: 'D' }), 'D');
assert.equal(verb({ kind: 'pop' }), 'B');
assert.deepEqual(engine.readInactiveEntries(engine.rootRef), [{ path: '/v', value: ['D'] }]);
assert.equal(verb({ kind: 'clear' }), undefined);
assert.deepEqual(engine.readInactiveEntries(engine.rootRef), [{ path: '/v', value: [] }]);

const objectList = {
  type: 'object', properties: {
    show: boolean, open: boolean,
    v: { type: 'array', controls: { active: '/open', inactiveValue: [] }, items: {
      type: 'object', properties: { x: { ...string, controls: { active: '/show', unsetOnInactive: false } } },
    } },
  },
};
const mounted = buildFieldNodeTree({ jsonSchema: objectList, defaultValue: { show: false, open: true, v: [{ x: 'original' }] }, validationMode: 0 });

  assert.ok(mounted.runtime.settlementState, 'prepared native engine');
mountFieldNode(mounted, undefined, undefined, { deferValidation: true });
const item = mounted.find('/v/0')!;
const array = mounted.find('/v')!;
array.insert(0, { x: 'new' });
assert.equal(mounted.find('/v/1'), item);
assert.deepEqual(item.defaultValue, { x: 'original' });
assert.deepEqual(mounted.inactiveValues, [{ path: '/v/0/x', value: 'new' }, { path: '/v/1/x', value: 'original' }]);
array.remove(0);
assert.equal(mounted.find('/v/0'), item);
assert.deepEqual(mounted.inactiveValues, [{ path: '/v/0/x', value: 'original' }]);
mounted.find('/open')!.setValue(false);
assert.deepEqual(mounted.inactiveValues, [{ path: '/v', value: [] }]);
mounted.find('/open')!.setValue(true);
assert.equal(mounted.find('/v/0'), null);
assert.deepEqual(mounted.inactiveValues, []);
const nested = { type: 'object', properties: { values: { type: 'array', items: string } } };
const tupleSchema = {
  type: 'object', properties: {
    open: boolean, enabled: boolean,
    v: { type: 'array', items: nested, prefixItems: [nested], controls: { active: '/open' } },
    defaults: { type: 'array', items: string, prefixItems: [{ ...string, default: 'Dq', controls: { active: '/enabled' } }] },
  },
};
const tuple = buildFieldNodeTree({
  jsonSchema: tupleSchema,
  defaultValue: { open: true, enabled: false, v: [{ values: ['initial'] }], defaults: [] },
  validationMode: 0,
});

  assert.ok(tuple.runtime.settlementState, 'prepared native engine');
mountFieldNode(tuple, undefined, undefined, { deferValidation: true });
tuple.find('/v/0/values/0')!.setValue('edited');
tuple.find('/v')!.insert(0, { values: ['new'] });
const movedInner = tuple.find('/v/1/values/0')!;
assert.equal(movedInner.outputValue, 'edited');
assert.equal(movedInner.defaultValue, 'initial');
movedInner.resetSubtree();
assert.equal(movedInner.outputValue, 'initial');
assert.equal(tuple.outputValue.defaults, undefined);
tuple.find('/enabled')!.setValue(true);
assert.deepEqual(tuple.outputValue.defaults, ['Dq']);
console.log('Retained-array verbs, moved originals, kept extent and gated tuple defaults passed.');
