import type { BlueprintSchema } from '../../../../../../../structures/blueprint';
// A container's twin stays `out(p)` (T1): after the mount and after every operation of seeded streams over a plain form
// and two forms with arrays (leaf and object writes, merges, resets, context changes and the array verbs of the
// occurrence-table stream, operation/utils/__tests__/occurrenceTable.test.ts, on its schema), every live container's
// twin, when it keeps one, equals `buildOutput` and is not the published object (E1), and every live container's solved
// output equals `buildOutput` (E2). `buildOutput` refreshes a slot's cached undeclared keys; the check restores them so
// it changes nothing the next commit reads. Run: node --import tsx --test <this file> (from the schema-form package
// directory).
import assert from 'node:assert/strict';
import { test } from 'vitest';

import { blueprint } from '../../../../../../compile';
import { describeBlueprint } from '../../../../blueprintInput';
import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import { compileFormInput } from '../../../../graph/utils/compileFormInput';
import { createForm } from '../createForm';
import { clearItems } from '../inputs/clearItems';
import { insertItem } from '../inputs/insertItem';
import { merge } from '../inputs/merge';
import { removeItem } from '../inputs/removeItem';
import { resetSubtree } from '../inputs/resetSubtree';
import { setContext } from '../inputs/setContext';
import { write } from '../inputs/write';
import type { Form } from '../../../../../structures/state/types/form';
import { findOccurrence } from '../../../../../structures/state/utils/address/findOccurrence';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';

/** The plain form: the contract frame test's schema with a deeper object and an object whose child omits `''`. */
const PLAIN_SCHEMA = {
  type: 'object',
  required: ['a'],
  properties: {
    a: { type: 'number', default: 1 },
    b: { type: 'number', controls: { derived: '(../a ?? 0) * 2' } },
    c: { type: 'string', controls: { visible: '(../a ?? 0) > 1', readOnly: '@.ro === true' } },
    d: { type: 'object', properties: { e: { type: 'boolean', default: true }, f: { type: 'integer', nullable: true } } },
    g: { type: 'object', properties: { h: { type: 'object', properties: { i: { type: 'string' }, j: { type: 'number', controls: { derived: '(../../../a ?? 0) + 1' } } } }, k: { type: 'string' } } },
  },
};
/** The occurrence-table stream's schema: an array of objects with a derived child and a nested array, and a tuple. */
const ARRAY_SCHEMA = {
  type: 'object',
  properties: {
    t: { type: 'number', default: 5 },
    rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number', default: 1 }, b: { type: 'number', controls: { derived: '(../a ?? 0) + (../../../t ?? 0)' } }, sub: { type: 'array', items: { type: 'number' } } } } },
    tags: { type: 'array', prefixItems: [{ type: 'string' }], items: { type: 'number', default: 0 } },
  },
};
/** Items whose children turn visible and hidden, and an item object holding an object. */
const VISIBLE_ITEMS_SCHEMA = {
  type: 'object',
  properties: {
    n: { type: 'number', default: 1 },
    list: { type: 'array', items: { type: 'object', properties: { x: { type: 'number' }, y: { type: 'string', controls: { visible: '(../x ?? 0) > 1' } }, o: { type: 'object', properties: { p: { type: 'string' } } } } } },
  },
};
const VALUES: readonly unknown[] = [undefined, 0, 2, 3, '', 'x', null, true, { a: 2 }, { a: 4, sub: [1, 2] }, { z: 1 }, { x: 3, y: 'v' }, { p: 'q', w: 1 }, [1], new Date(0)];
const PATCHES: readonly unknown[] = [{ e: false }, { zz: 1 }, { zz: undefined }, { h: { i: '' } }, { k: 'x', extra: [1] }, { a: 3 }, { x: 0 }];

function nextRandom(seed: number): () => number {
  let state = seed;
  return () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
}

function pick<T>(list: readonly T[], random: () => number): T {
  return list[Math.floor(random() * list.length)];
}

/** The live occurrences that pass `keep`. */
function listLive(form: Form, keep: (id: number) => boolean): number[] {
  return form.kind.flatMap((_, id) => (form.live[id] && keep(id) ? [id] : []));
}

/** One array verb, as the occurrence-table stream draws it: the tuple `tags` (`tuple`) takes only push and update past its prefix. */
function operateArray(form: Form, array: number, isTuple: boolean, random: () => number): void {
  const value = pick(VALUES, random);
  const count = form.members[array];
  const index = Math.floor(random() * (count + 1));
  const randomValue = random();
  if (randomValue < 0.3) insertItem(form, array, count, value);
  else if (randomValue < 0.45 && !isTuple) insertItem(form, array, index, value);
  else if (randomValue < 0.6 && !isTuple && count > 0) removeItem(form, array, Math.min(index, count - 1));
  else if (randomValue < 0.7 && !isTuple) clearItems(form, array);
  else if (count > (isTuple ? 1 : 0)) write(form, form.items[array]![Math.max(Math.min(index, count - 1), isTuple ? 1 : 0)], value);
}

/** One operation of the stream: a write to a live field, a merge into a live object, a reset, a context change, or an array verb. */
function operate(form: Form, tuple: number, random: () => number): void {
  form.sourceTouched.length = form.sourceBefore.length = 0;
  const inTuple = (id: number) => id === tuple || form.parent[id] === tuple;
  const fields = listLive(form, (id) => id > 0 && form.kind[id] <= ARRAY && !inTuple(id));
  const arrays = listLive(form, (id) => form.kind[id] === ARRAY);
  const randomValue = random();
  if (randomValue < 0.3) write(form, pick(fields, random), pick(VALUES, random));
  else if (randomValue < 0.42) merge(form, pick(listLive(form, (id) => form.kind[id] === OBJECT), random), pick(PATCHES, random));
  else if (randomValue < 0.5) resetSubtree(form, pick(fields, random));
  else if (randomValue < 0.55) setContext(form, { '@': { ro: random() < 0.5 } });
  else if (arrays.length > 0) {
    const array = pick(arrays, random);
    operateArray(form, array, array === tuple, random);
  } else write(form, pick(fields, random), pick(VALUES, random));
}

/** `out(p)` of the current state, with the slot's cached undeclared keys left as the engine had them. */
function readFull(form: Form, occurrence: number): unknown {
  const at = form.slot[occurrence];
  const [source, extras] = [form.extrasSrc[at], form.extrasList[at]];
  const out = buildOutput(form, occurrence);
  form.extrasSrc[at] = source;
  form.extrasList[at] = extras;
  return out;
}

/** E1 and E2 over every live container; returns the number of twins checked. */
function expectTwins(form: Form, when: string): number {
  let twins = 0;
  for (let kindIndex = 0; kindIndex < form.kind.length; kindIndex++) {
    if (!form.live[kindIndex] || (form.kind[kindIndex] !== OBJECT && form.kind[kindIndex] !== ARRAY)) continue;
    const full = readFull(form, kindIndex);
    assert.ok(isSameOutput(form.solved[kindIndex], full), `${when}: E2 at ${kindIndex}: ${JSON.stringify(form.solved[kindIndex])} vs ${JSON.stringify(full)}`);
    const twin = form.twin[kindIndex];
    if (twin === null) continue;
    twins++;
    assert.ok(isSameOutput(twin, full), `${when}: E1 at ${kindIndex}: twin ${JSON.stringify(twin)} vs ${JSON.stringify(full)}`);
    assert.notEqual(twin, form.solved[kindIndex], `${when}: E1 at ${kindIndex}: the twin is the published object`);
  }
  return twins;
}

const FORMS: [string, BlueprintSchema, unknown][] = [
  ['plain', PLAIN_SCHEMA, { a: 2, c: 'x', d: { f: 1, zz: 2 }, g: { h: { i: 'v' } } }],
  ['arrays', ARRAY_SCHEMA, { rows: [{ a: 1 }, { sub: [1] }], tags: ['x', 1] }],
  ['visible items', VISIBLE_ITEMS_SCHEMA, { list: [{ x: 2, y: 'a', o: { p: 'b' } }, { x: 0 }] }],
];
const SEEDS = 4;
const OPERATIONS = 200;

for (const [name, schema, data] of FORMS)
  test(`every live container's twin and solved output equal out(p) after each operation: ${name}`, () => {
    const compiled = compileFormInput(describeBlueprint(blueprint(schema)));
    assert.ok(typeof compiled !== 'string', 'the schema is in the compiled scope');
    const tuple = form0Tuple(compiled.graph);
    let operations = 0;
    let twins = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const form = createForm(compiled.graph, data, { '@': {} });
      twins += expectTwins(form, `seed ${seed} after the mount`);
      const random = nextRandom(seed);
      for (let step = 0; step < OPERATIONS; step++) {
        operate(form, tuple === -1 ? -1 : form.instanceMap[0][tuple], random);
        operations++;
        twins += expectTwins(form, `seed ${seed} after operation ${step}`);
      }
    }
    assert.equal(operations, SEEDS * OPERATIONS);
    assert.ok(twins > operations, `twins were kept and checked (${twins})`);
  });

/** The root instance's local index of the tuple `tags`, -1 when the form has none. */
function form0Tuple(graph: { childByKey: readonly (Map<string, number[]> | null)[] }): number {
  return graph.childByKey[0]?.get('tags')?.[0] ?? -1;
}

test('rebuilds the solved object when a whole write installs an opaque source', () => {
  const compiled = compileFormInput(describeBlueprint(blueprint(PLAIN_SCHEMA)));
  assert.ok(typeof compiled !== 'string');
  const form = createForm(compiled.graph, {}, { '@': {} });
  const h = findOccurrence(form, '/g/h');
  assert.ok(h !== null);
  const date = new Date(0);
  write(form, h, date);
  assert.strictEqual(readFull(form, h), date);
  assert.strictEqual(form.solved[h], date);
  expectTwins(form, 'after writing the date');
});

const EDITED_SNAPSHOT_SCHEMA = {
  type: 'object',
  properties: { a: { type: 'string' }, b: { type: 'string' } },
};

for (const { name, initial, edit, writeValue, expected, isChanged } of [
  {
    name: 'publishes a new root when the private twin changed even if a consumer wrote the same value',
    initial: { a: 'A', b: 'B' },
    edit: { a: 'A2' },
    writeValue: 'A2',
    expected: { a: 'A2', b: 'B' },
    isChanged: true,
  },
  {
    name: 'leaves an edited snapshot alone when a write leaves the private twin unchanged',
    initial: { b: 'B' },
    edit: { b: 'ghost' },
    writeValue: '',
    expected: { b: 'ghost' },
    isChanged: false,
  },
]) {
  test(name, () => {
    const compiled = compileFormInput(describeBlueprint(blueprint(EDITED_SNAPSHOT_SCHEMA)));
    assert.ok(typeof compiled !== 'string');
    const form = createForm(compiled.graph, initial, { '@': {} });
    const child = findOccurrence(form, '/a');
    assert.ok(child !== null);
    let notices = 0;
    form.listeners[0] = [() => { notices++; }];
    const previous = form.published[0] as Record<string, unknown>;
    Object.assign(previous, edit);
    write(form, child, writeValue);
    assert.deepEqual(form.published[0], expected);
    assert.equal(form.published[0] !== previous, isChanged);
    assert.equal(notices, isChanged ? 1 : 0);
  });
}
