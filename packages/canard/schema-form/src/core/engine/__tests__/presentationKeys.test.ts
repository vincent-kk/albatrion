import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** Read the published group itself so a copied object cannot pass an identity check. */
function presentation(node: FieldNode) {
  return (node.jsonSchema as { presentation: Record<string, unknown> }).presentation;
}

/** Each independent gate contributes to the same field without changing its lifetime. */
function mount(base: object, first: object, second: object): FieldNode {
  const piece = (key: string, hints: object) => ({
    controls: { active: '/' + key + ' === 1' },
    properties: { field: hints },
  });
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: { type: 'number' },
        b: { type: 'number' },
        field: { type: 'string', presentation: base },
      },
      allOf: [piece('a', first), piece('b', second)],
    } as AuthoredSchema,
    defaultValue: { a: 0, b: 0, field: 'initial' } as never,
  }) as FieldNode;
}

it('restores each earlier supplier as two pieces leave in turn', () => {
  const base = { inputType: 'base', required: false, label: 'base' };
  const first = { inputType: 'first', required: true, style: { color: 'blue' } };
  const second = { inputType: 'second', required: undefined, style: { width: 2 }, badge: 'new' };
  const root = mount(base, { presentation: first }, { presentation: second });
  const field = root.find('/field')!;
  const a = root.find('/a')!;
  const b = root.find('/b')!;
  expect(presentation(field)).toBe(base);
  a.setValue(1);
  const one = presentation(field);
  expect(one).toStrictEqual({ ...base, ...first });
  b.setValue(1);
  const both = presentation(field);
  expect(both).toStrictEqual({ ...base, ...second, required: true });
  expect(both.style).toBe(second.style);
  field.setValue('edited');
  expect(presentation(field)).toBe(both);
  b.setValue(0);
  expect(presentation(field)).toBe(one);
  a.setValue(0);
  expect(presentation(field)).toBe(base);
  b.setValue(1);
  expect(presentation(field)).toStrictEqual({ ...base, ...second, required: false });
  a.setValue(1);
  expect(presentation(field)).toBe(both);
});

it('reuses the single supplier through changes to other hints', () => {
  const base = { inputType: 'base' };
  const root = mount(base, { title: 'first' }, { presentation: { required: undefined } });
  const field = root.find('/field')!;
  root.find('/a')!.setValue(1);
  expect(presentation(field)).toBe(base);
  root.find('/b')!.setValue(1);
  expect(presentation(field)).toBe(base);
  expect(Object.isFrozen(base)).toBe(false);
});

it('keeps a merged group when only the title changes', () => {
  const root = mount({ inputType: 'base' }, { presentation: { required: true } }, { title: 'new' });
  const field = root.find('/field')!;
  root.find('/a')!.setValue(1);
  const merged = presentation(field);
  root.find('/b')!.setValue(1);
  expect(field.jsonSchema).toHaveProperty('title', 'new');
  expect(presentation(field)).toBe(merged);
});

it('reads the destination keys when a row moves between two uses of one target', () => {
  const $ref = '#/$defs/base';
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { base: { type: 'string', presentation: { inputType: 'target' } } },
      properties: {
        rows: {
          type: 'array',
          prefixItems: [{ $ref, presentation: { required: true } }],
          items: { $ref, presentation: { controlled: true } },
        },
      },
    } as AuthoredSchema,
    defaultValue: { rows: ['first', 'second'] } as never,
  }) as FieldNode;
  const rows = root.find('/rows') as ArrayNode;
  const row = root.find('/rows/1')!;
  const tail = presentation(row);
  expect(tail).toStrictEqual({ inputType: 'target', controlled: true });
  rows.remove(0);
  const head = root.find('/rows/0')!;
  expect(head).not.toBe(row);
  expect(head.value).toBe('second');
  expect(presentation(head)).toStrictEqual({ inputType: 'target', required: true });
  expect(presentation(row)).toBe(tail);
  rows.insert(0, 'new');
  const returned = root.find('/rows/1')!;
  expect(returned).not.toBe(head);
  expect(returned.value).toBe('second');
  expect(presentation(returned)).toBe(tail);
});
