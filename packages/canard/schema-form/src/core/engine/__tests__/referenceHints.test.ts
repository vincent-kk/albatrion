import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** The same target supplies a property and a list item with opposite key orders. */
function mount(target: object, local: object): FieldNode[] {
  const $ref = '#/$defs/base';
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { base: { type: 'number', ...target } },
      properties: {
        field: { $ref, ...local },
        rows: { type: 'array', items: { ...local, $ref } },
      },
    } as AuthoredSchema,
    defaultValue: { field: 3, rows: [3] } as never,
  }) as FieldNode;
  return [root.find('/field')!, root.find('/rows/0')!];
}

it('combines visibility by conjunction and locks by disjunction', () => {
  const restrictive = { controls: { visible: false, readOnly: true, disabled: true } };
  const permissive = { controls: { visible: true, readOnly: false, disabled: false } };
  for (const node of [...mount(restrictive, permissive), ...mount(permissive, restrictive)])
    expect([node.isVisible, node.isReadOnly, node.isDisabled]).toEqual([false, true, true]);
});

it('selects hints by setting and intersects constraints', () => {
  const target = {
    title: 'target', minimum: 2, maximum: 10, readOnly: true, default: 3,
    controls: { default: 4 }, options: { trim: true },
  };
  const local = {
    title: 'local', minimum: 1, maximum: 9, readOnly: false, default: 5,
    controls: { default: 6 }, options: { trim: false },
  };
  for (const node of mount(target, local))
    expect(node.jsonSchema).toMatchObject({
      ...local, minimum: 2, readOnly: true,
    });
});

it('takes presentation as one value, including keys unique to the use', () => {
  const target = { presentation: { inputType: 'target', required: true } };
  const local = { presentation: { inputType: 'local', controlled: true } };
  for (const node of mount(target, local))
    expect(node.jsonSchema).toHaveProperty('presentation', local.presentation);
});

it('keeps a presentation through an undefined setting on either side', () => {
  const given = { presentation: { inputType: 'given' } };
  const absent = { presentation: undefined };
  for (const node of [...mount(given, absent), ...mount(absent, given)])
    expect(node.jsonSchema).toHaveProperty('presentation', given.presentation);
});
