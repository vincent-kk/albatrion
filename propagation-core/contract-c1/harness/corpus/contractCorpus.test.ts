// Conformance unit 1 corpus: the schema forms the contract corrections name, mounted and driven through the
// product's fixture so the harness compares every live field after each solve. A case whose mount throws is
// reported by its test failing; the harness log counts its fields.
import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { ValidationMode } from '@/schema-form/core/engine/types/state';

const mount = (jsonSchema: unknown, defaultValue?: unknown) =>
  nodeFromJSONSchema({ jsonSchema: jsonSchema as any, defaultValue, validationMode: ValidationMode.None } as any) as any;

it('C-ref: one $ref template bound at two properties with different controls.fields', () => {
  const root = mount({
    type: 'object',
    $defs: { pair: { type: 'object', properties: { a: { type: 'string' }, b: { type: 'string' } } } },
    properties: {
      flag: { type: 'boolean' },
      left: { $ref: '#/$defs/pair', controls: { fields: [{ targets: ['a'], controls: { visible: false } }] } },
      right: { $ref: '#/$defs/pair', controls: { fields: [{ targets: ['b'], controls: { active: '../flag === true' } }] } },
    },
  }, { flag: false, left: { a: 'x', b: 'y' }, right: { a: 'p', b: 'q' } });
  root.find('/flag').setValue(true);
  root.find('/flag').setValue(false);
  expect(root.find('/right/a')).toBeTruthy();
});

it('C-nested-fields: a fields entry nested in a fields entry controls is refused by analysis', () => {
  expect(() => mount({
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      box: { type: 'object', properties: { inner: { type: 'object', properties: { x: { type: 'string' } } }, other: { type: 'string' } } },
    },
    controls: { fields: [{ targets: ['box'], controls: { fields: [{ targets: ['inner'], controls: { active: '../../on === true' } }] } }] },
  }, { on: true, box: { inner: { x: 'v' }, other: 'o' } })).toThrow(/UNKNOWN_GROUP_KEY/);
});

it('C-false-property: properties { x: false }', () => {
  expect(() => mount({ type: 'object', properties: { x: false, y: { type: 'string' } } }, { y: 'v' })).toThrow();
  const root = mount({
    type: 'object',
    properties: { on: { type: 'boolean' }, x: { type: 'string' } },
    if: { properties: { on: { const: true } } },
    then: { properties: { x: false } },
  }, { on: false, x: 'v' });
  root.find('/on').setValue(true);
  root.find('/on').setValue(false);
  expect(root.find('/on')).toBeTruthy();
});

it('C-candidates: an address with two candidates whose first typed facet is in the second', () => {
  const root = mount({
    type: 'object',
    properties: { kind: { type: 'string' } },
    if: { properties: { kind: { const: 'a' } } },
    then: { properties: { v: { title: 'untyped' } } },
    else: { properties: { v: { type: 'number' } } },
  }, { kind: 'a', v: 1 });
  root.find('/kind').setValue('b');
  root.find('/kind').setValue('a');
  const second = mount({
    type: 'object',
    properties: { kind: { type: 'string' } },
    oneOf: [
      { properties: { kind: { const: 'a' }, v: { description: 'untyped' } } },
      { properties: { kind: { const: 'b' }, v: { type: 'number' } } },
    ],
  }, { kind: 'b', v: 1 });
  second.find('/kind').setValue('a');
  expect(root.find('/kind')).toBeTruthy();
});

it('C-virtual: a virtual group with derived and default elements', () => {
  const root = mount({
    type: 'object',
    properties: { a: { type: 'string' }, b: { type: 'string' }, seed: { type: 'string' }, c: { type: 'string' }, d: { type: 'string' } },
    options: {
      virtual: {
        pair: { fields: ['a', 'b'], controls: { default: ['da', 'db'] } },
        formula: { fields: ['c', 'd'], controls: { derived: '[ ../seed , ../seed ]', active: '../seed !== "off"' } },
      },
    },
  }, { seed: 's' });
  root.find('/seed').setValue('t');
  root.find('/seed').setValue('off');
  root.find('/seed').setValue('u');
  expect(root.find('/a')).toBeTruthy();
});

it('C-recursive: a recursive $ref to depth 4', () => {
  const root = mount({
    $defs: { tree: { type: 'object', properties: { name: { type: 'string' }, child: { $ref: '#/$defs/tree' } } } },
    $ref: '#/$defs/tree',
  }, { name: '0', child: { name: '1', child: { name: '2', child: { name: '3', child: { name: '4' } } } } });
  root.find('/child/child/child/name').setValue('x');
  expect(root.find('/child/child/child/child')).toBeTruthy();
});

it('C-fallback: a field whose only shapes are two selected oneOf branches reads the static kinds of nullable rows', () => {
  const root = mount({
    type: 'object',
    properties: { flag: { type: 'number' } },
    oneOf: [
      { controls: { active: '../flag !== 1' }, properties: { v: { type: 'string', nullable: true } } },
      { controls: { active: '../flag !== 2' }, properties: { v: { type: 'number', nullable: true } } },
    ],
  }, { flag: 0, v: null });
  root.find('/flag').setValue(1);
  root.find('/flag').setValue(0);
  expect(root.find('/flag')).toBeTruthy();
});

it('C-fields-own-gate: a fields entry whose own active gate selects its controls on a child another declaration admits', () => {
  const root = mount({
    type: 'object',
    properties: { on: { type: 'boolean' }, x: { type: 'string' } },
    allOf: [{ properties: { x: { type: 'string', title: 'admitted' } } }],
    controls: { fields: [{ targets: ['x'], controls: { active: '../on === true', readOnly: true } }] },
  }, { on: false, x: 'v' });
  root.find('/on').setValue(true);
  expect(root.find('/x')).toBeTruthy();
  root.find('/on').setValue(false);
});

it('C-nullable-untyped: a nullable row with no authored kinds, its only shapes untyped', () => {
  const root = mount({
    type: 'object',
    properties: { flag: { type: 'number' }, v: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
  }, { flag: 0, v: null });
  root.find('/flag').setValue(1);
  root.find('/v').setValue(null);
  expect(root.find('/flag')).toBeTruthy();
});
