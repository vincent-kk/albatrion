import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, FieldNodeEventType, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { discardInput } from './fixtures/model-answers/discardInput';

/** A supplied value exposes a rerun even though the formula's own argument never changes. */
function mountReference(target?: string[], watch?: string[] | string): FieldNode {
  const $ref = '#/$defs/base';
  const controls = { watch };
  const field = { $ref, controls };
  const number = { type: 'number' };
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { base: { ...number, controls: { derived: '/source + 1', watch: target } } },
      properties: {
        source: number,
        left: number,
        right: number,
        field,
        rows: {
          type: 'array',
          items: { type: 'object', properties: { field: { controls, $ref } } },
        },
      },
    } as AuthoredSchema,
    defaultValue: { source: 3, left: 1, right: 2, field: 9, rows: [{ field: 9 }] } as never,
  }) as FieldNode;
}

it.each([
  [['/left'], undefined, [1]],
  [undefined, ['/right'], [2]],
  [['/left'], ['/right', '/source'], [2, 3]],
  [['/left'], [], []],
] as const)('shows only the winning watch list for %j and %j', (target, local, expected) => {
  const root = mountReference(target && [...target], local && [...local]);
  for (const path of ['/field', '/rows/0/field'])
    expect(root.find(path)!.watchValues).toStrictEqual(expected);
});

it('reruns the formula for a winning watch alone at either depth', () => {
  const root = mountReference(['/left'], ['/right']);
  const fields = [root.find('/field')!, root.find('/rows/0/field')!];
  for (const field of fields) field.setValue(23);
  root.find('/left')!.setValue(7);
  expect(fields.map((field) => field.value)).toEqual([23, 23]);
  root.find('/right')!.setValue(8);
  expect(fields.map((field) => field.value)).toEqual([4, 4]);
});

it('an empty watch list removes the target subscription', () => {
  const root = mountReference(['/left'], []);
  root.find('/left')!.setValue(7);
  expect(root.find('/field')!.value).toBe(9);
});

it('inherits the target subscription through undefined', () => {
  const root = mountReference(['/left'], undefined);
  root.find('/left')!.setValue(7);
  expect(root.find('/field')!.value).toBe(4);
});

it('a single string supplies no watched paths and masks the target list', () => {
  const root = mountReference(['/left'], '/right');
  expect(root.find('/field')!.watchValues).toStrictEqual([]);
  root.find('/left')!.setValue(7);
  root.find('/right')!.setValue(8);
  expect(root.find('/field')!.value).toBe(9);
});
it('delivers changes through the winning watch paths alone', () => {
  const root = mountReference(['/left'], ['/right']);
  const field = root.find('/field')!;
  const revision = () => field.revision(FieldNodeEventType.UpdateControlledProperties);
  const initial = revision();
  root.find('/left')!.setValue(7);
  expect(revision()).toBe(initial);
  root.find('/right')!.setValue(8);
  expect(revision()).toBeGreaterThan(initial);
  expect(field.watchValues).toStrictEqual([8]);
});
/** The same field is shown once and repeated in a row, whose absolute paths bind as externals. */
function mountPieces(): FieldNode {
  const number = { type: 'number' };
  const field = { ...number, controls: { derived: '/source + 1', watch: ['/fallback'] } };
  const piece = (mode: number, watch: string[]) => ({
    controls: { active: '/mode === ' + mode },
    properties: { field: { controls: { watch } } },
  });
  const row = {
    type: 'object',
    properties: { field },
    allOf: [piece(1, ['/left']), piece(2, ['/right']), piece(3, [])],
  };
  return nodeFromJSONSchema({
    jsonSchema: {
      ...row,
      properties: {
        field, mode: number, left: number, right: number, source: number, fallback: number,
        fail: number,
        rows: { type: 'array', items: row },
      },
      allOf: [...row.allOf, {
        controls: { active: '/fail === 1' },
        properties: {
          loop: { ...number, default: 1, controls: { active: '/loop === undefined' } },
        },
      }],
    } as AuthoredSchema,
    defaultValue: {
      field: 9, mode: 1, left: 1, right: 2, source: 3, fallback: 4, rows: [{ field: 9 }],
    } as never,
  }) as FieldNode;
}

it('displays exactly the selected watch, including the empty list', () => {
  const root = mountPieces();
  const field = root.find('/field')!;
  const row = root.find('/rows/0/field')!;
  const read = () => [field.watchValues, row.watchValues];
  expect(read()).toStrictEqual([[1], [1]]);
  root.find('/mode')!.setValue(2);
  expect(read()).toStrictEqual([[2], [2]]);
  root.find('/mode')!.setValue(3);
  expect(read()).toStrictEqual([[], []]);
  root.find('/mode')!.setValue(0);
  expect(read()).toStrictEqual([[4], [4]]);
});

it('starts watching the new paths without replacing a supplied value', () => {
  const root = mountPieces();
  const fields = [root.find('/field')!, root.find('/rows/0/field')!];
  const read = () => fields.map((field) => field.value);
  root.find('/mode')!.setValue(2);
  expect(read()).toEqual([9, 9]);
  for (const field of fields) field.setValue(23);
  root.find('/left')!.setValue(8);
  root.find('/fallback')!.setValue(7);
  expect(read()).toEqual([23, 23]);
  root.find('/right')!.setValue(9);
  expect(read()).toEqual([4, 4]);
});

it('ignores paths from inactive pieces and superseded base watches', () => {
  const root = mountPieces();
  const field = root.find('/field')!;
  field.setValue(23);
  root.find('/right')!.setValue(8);
  root.find('/fallback')!.setValue(7);
  expect(field.value).toBe(23);
  root.find('/left')!.setValue(6);
  expect(field.value).toBe(4);
});

it('stops observing the base watch when a piece supplies an empty list', () => {
  const root = mountPieces();
  root.find('/mode')!.setValue(3);
  const field = root.find('/field')!;
  field.setValue(23);
  root.find('/fallback')!.setValue(7);
  expect(field.value).toBe(23);
});

it('keeps the prior watch after a discarded switch', () => {
  const root = mountPieces();
  const field = root.find('/field')!;
  field.setValue(23);
  discardInput(() => root.setValue({ mode: 2, fail: 1 }, SetValueOption.Merge));
  expect(field.watchValues).toStrictEqual([1]);
  root.find('/right')!.setValue(7);
  expect(field.value).toBe(23);
  root.find('/left')!.setValue(8);
  expect(field.value).toBe(4);
});

it('preserves a manual value when only the losing formula input changes', () => {
  const piece = (derived: string) => ({
    controls: { active: '/mode === 1' },
    properties: { field: { type: 'number', controls: { derived } } },
  });
  const number = { type: 'number' };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { mode: number, a: number, b: number },
      allOf: [piece('/a + 1'), piece('/b + 1')],
    } as AuthoredSchema,
    defaultValue: { mode: 1, a: 1, b: 2 } as never,
  }) as FieldNode;
  const field = root.find('/field')!;
  expect(field.value).toBe(3);
  field.setValue(23);
  root.find('/a')!.setValue(7);
  expect(field.value).toBe(23);
  root.find('/b')!.setValue(9);
  expect(field.value).toBe(10);
});
