import assert from 'node:assert/strict';

import { ARRAY, OBJECT } from '../../../../src/core/engine/processes/calculate/structures/graph/constants/occurrenceKinds.ts';
import { readChildren } from '../../../../src/core/engine/processes/calculate/processes/settle/utils/lifetimes/readChildren.ts';
import type { EngineState } from '../../../../src/core/engine/processes/calculate/structures/state/types/engineState.ts';
import type { Form } from '../../../../src/core/engine/processes/calculate/structures/state/types/form.ts';
import { buildOutput } from '../../../../src/core/engine/processes/calculate/structures/state/utils/readings/buildOutput.ts';
import { isSameOutput } from '../../../../src/core/engine/processes/calculate/structures/state/utils/values/isSameOutput.ts';
import { childRefEdits } from '../../../../src/core/engine/processes/calculate/structures/contract/utils/readings/childRefEdits.ts';

let boundaries = 0, outputs = 0, untouchedOutputs = 0, childLists = 0, recordLists = 0, edits = 0;
let untouchedChildLists = 0, untouchedRecordLists = 0;
const previousRefs = new WeakMap<EngineState, Map<number, readonly number[]>>();
const previousRecords = new WeakMap<object, {
  children: readonly object[];
  members: readonly object[];
  lookup: Record<string, object>;
  entries: readonly (readonly [string, object])[];
  value: unknown;
  valueCopy: unknown;
}>();

function checkFullOutput(state: EngineState, form: Form): void {
  ++boundaries;
  const rebuilt = new Map<number, unknown>();
  const scratch = { ...form, extrasSrc: [...form.extrasSrc], extrasList: [...form.extrasList], bareCopies: new WeakMap() };
  const read = (id: number): unknown => {
    if (!form.live[id]) return form.solved[id];
    if (!rebuilt.has(id))
      rebuilt.set(id, form.kind[id] === OBJECT || form.kind[id] === ARRAY ? buildOutput(scratch, id, read) : form.solved[id]);
    return rebuilt.get(id);
  };
  for (let id = 0; id < form.kind.length; ++id) {
    if (!form.live[id] || (form.kind[id] !== OBJECT && form.kind[id] !== ARRAY)) continue;
    const full = read(id);
    assert.ok(isSameOutput(form.published[id], full), `output differs: ${id} ${JSON.stringify(form.published[id])} != ${JSON.stringify(full)}`);
    ++outputs;
    const previous = state.readings[state.refOf[id]];
    if (previous && form.builtAt[id] !== form.operation) {
      assert.strictEqual(form.published[id], previous.value, `untouched value identity differs: ${id}`);
      ++untouchedOutputs;
    }
  }
}

function checkFullChildRefs(state: EngineState, form: Form): void {
  const previous = previousRefs.get(state);
  const current = new Map<number, readonly number[]>();
  for (let id = 0; id < form.kind.length; ++id) {
    if (!form.live[id] || state.refGen[id] !== form.gen[id]) continue;
    const ref = state.refOf[id];
    const refs = state.readings[ref]?.childRefs;
    if (!refs) continue;
    const full = readChildren(form, id).filter((child) => form.live[child] && state.refGen[child] === form.gen[child])
      .map((child) => state.refOf[child]);
    assert.deepStrictEqual(refs, full, `child references differ: ${id}`);
    const before = previous?.get(ref);
    if (before?.length === full.length && before.every((child, index) => child === full[index])) {
      assert.strictEqual(refs, before, `untouched child reference view differs: ${id}`);
      ++untouchedChildLists;
    }
    current.set(ref, refs);
    ++childLists;
  }
  previousRefs.set(state, current);
}

function checkRecordLinks(scope): void {
  const { binding, engine } = scope;
  for (const [ref, node] of binding.records) {
    const reading = engine.read(ref);
    if (!reading?.childRefs) continue;
    const members = reading.childRefs.map((child) => binding.records.get(child));
    const full = Object.assign(Object.create(null), Object.fromEntries(members.map((child) => [child.name, child])));
    const ordered = node.behavior.type === 'virtual' ? members : Object.values(full);
    const keys = Object.keys(full);
    assert.deepStrictEqual(Object.keys(node.__childrenByName__), keys, `child names differ: ${node.path}`);
    assert.equal(node.children.length, ordered.length, `child count differs: ${node.path}`);
    ordered.forEach((child, index) => assert.strictEqual(node.children[index], child, `child identity differs: ${node.path} ${index}`));
    for (const name of Object.keys(full)) assert.strictEqual(node.__childrenByName__[name], full[name], `lookup differs: ${node.path} ${name}`);
    const before = previousRecords.get(node);
    if (before) {
      assert.deepStrictEqual(Object.keys(before.lookup), before.entries.map(([name]) => name), `previous lookup keys changed: ${node.path}`);
      assert.equal(before.children.length, before.members.length, `previous child count changed: ${node.path}`);
      before.members.forEach((child, index) => assert.strictEqual(before.children[index], child, `previous child changed: ${node.path} ${index}`));
      for (const [name, child] of before.entries) assert.strictEqual(before.lookup[name], child, `previous lookup changed: ${node.path} ${name}`);
      assert.ok(isSameOutput(before.value, before.valueCopy), `previous output changed: ${node.path}`);
      if (before.members.length === ordered.length && before.members.every((child, index) => child === ordered[index])
        && before.entries.every(([name], index) => name === keys[index])) {
        assert.strictEqual(node.children, before.children, `untouched child list identity differs: ${node.path}`);
        assert.strictEqual(node.__childrenByName__, before.lookup, `untouched child lookup identity differs: ${node.path}`);
        ++untouchedRecordLists;
      } else assert.notStrictEqual(node.__childrenByName__, before.lookup, `edited lookup reused: ${node.path}`);
    }
    const value = node.__outputValue__;
    previousRecords.set(node, {
      children: node.children, members: [...ordered], lookup: node.__childrenByName__,
      entries: Object.entries(node.__childrenByName__), value, valueCopy: copyCheckValue(value),
    });
    ++recordLists;
    if (childRefEdits.has(reading.childRefs)) ++edits;
  }
}

function copyCheckValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copyCheckValue);
  if (value === null || typeof value !== 'object') return value;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== null && prototype !== Object.prototype) return value;
  return Object.setPrototypeOf(Object.fromEntries(Object.entries(value).map(([key, member]) => [key, copyCheckValue(member)])), prototype);
}

Object.assign(globalThis, { sp4CheckFullOutput: checkFullOutput, sp4CheckFullChildRefs: checkFullChildRefs, sp4CheckRecordLinks: checkRecordLinks });
process.on('exit', () => console.log(JSON.stringify({
  boundaries, outputs, untouchedOutputs, childLists, untouchedChildLists, recordLists, untouchedRecordLists, edits,
})));
