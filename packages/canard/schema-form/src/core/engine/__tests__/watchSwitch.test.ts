import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** Two lists share the same formula so only changes to its inputs can replace the manual value. */
function mount(first: string[], second: string[], b: number): FieldNode {
  const number = { type: 'number' };
  const piece = (mode: number, watch: string[], derived?: string) => ({
    controls: { active: '/mode === ' + mode },
    properties: { field: { controls: { watch, derived } } },
  });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        mode: number, a: number, b: number, s: number,
        field: { ...number, controls: { derived: '/s + 1' } },
      },
      allOf: [piece(1, first), piece(2, second), piece(3, second, '/s + 2')],
    } as AuthoredSchema,
    defaultValue: { mode: 1, s: 3, a: 1, b } as never,
  }) as FieldNode;
  root.find('/field')!.setValue(23);
  return root;
}

// DECISIONS.md, "watch" list changes (Vincent, 12-28): switching paths alone preserves manual edits.
it.each([
  { first: ['/a'], second: ['/b'], b: 2 },
  { first: ['/a'], second: ['/b'], b: 1 },
  { first: ['/a'], second: [], b: 2 },
  { first: ['/a', '/b'], second: ['/b', '/a'], b: 2 },
  { first: ['/a', '/b'], second: ['/b', '/a'], b: 1 },
])('keeps a manual value across $first to $second with b = $b', ({ first, second, b }) => {
  const root = mount(first, second, b);
  const field = root.find('/field')!;
  root.find('/mode')!.setValue(2);
  expect(field.value).toBe(23);
  expect(field.watchValues).toStrictEqual(second.map((path) => root.find(path)!.value));
  root.find('/a')!.setValue(7);
  expect(field.value).toBe(second.includes('/a') ? 4 : 23);
  field.setValue(17);
  root.find('/b')!.setValue(8);
  expect(field.value).toBe(second.includes('/b') ? 4 : 17);
});

it('runs when the formula changes with the list', () => {
  const root = mount(['/a'], ['/b'], 2);
  root.find('/mode')!.setValue(3);
  expect(root.find('/field')!.value).toBe(5);
});

it('still sees a changed argument in the input that switches the list', () => {
  const root = mount(['/a'], ['/b'], 2);
  root.setValue({ mode: 2, s: 7 }, SetValueOption.Merge);
  expect(root.find('/field')!.value).toBe(8);
});

it('still sees a changed value at a retained path when the list is reordered', () => {
  const root = mount(['/a', '/b'], ['/b', '/a'], 2);
  root.setValue({ mode: 2, a: 7 }, SetValueOption.Merge);
  expect(root.find('/field')!.value).toBe(4);
});
