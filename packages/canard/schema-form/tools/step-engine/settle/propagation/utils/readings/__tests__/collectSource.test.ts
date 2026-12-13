// An item instance that holds an array with no item template moves to a position with another template, so its source
// is carried by `collectSource` (shiftTemplates); the array's stored payload moves whole (MODEL 86, 100, 126). Judged by
// the reference interpreter, run through core-m1's adapter; the core is driven through core-m1's probe engine, the
// only compile path that builds an untemplated array. Run: node --import tsx --test <this file> (from the schema-form
// package directory).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { probeEngine } from '../../../../../core-m1/engine';
import { referenceEngine } from '../../../../../core-m1/fixtures/reference/refEngine.mts';

const item = (extra: Record<string, unknown>) => ({ type: 'object', properties: { c: { type: 'array' }, ...extra } });
const SCHEMA = { type: 'object', properties: { t: { type: 'array', prefixItems: [item({})], items: item({ d: { type: 'number' } }) } } };

type Verb = (array: { insert(index: number, value: unknown): unknown; remove(index: number): unknown }) => unknown;
const CASES: [string, unknown, Verb][] = [
  ['insert(0) moves the prefix item into the tail', { t: [{ c: [1] }, { c: [2], d: 3 }] }, (t) => t.insert(0, { c: [9] })],
  ['remove(0) moves a tail item into the prefix', { t: [{ c: [1] }, { c: [2], d: 3 }, { c: [4], d: 5 }] }, (t) => t.remove(0)],
];

for (const [title, data, verb] of CASES)
  test(`an untemplated array keeps its stored payload when its item changes template: ${title}`, () => {
    const [core, reference] = [probeEngine, referenceEngine].map((engine) => {
      const root = engine.create(SCHEMA, data);
      verb(root.find('/t'));
      return root.value;
    });
    assert.deepEqual(core, reference);
  });
