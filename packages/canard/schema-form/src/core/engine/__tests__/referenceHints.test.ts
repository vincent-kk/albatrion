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

it('keeps distinct presentation keys and resolves conflicts at the use', () => {
  const target = { presentation: { inputType: 'target', required: true } };
  const local = { presentation: { inputType: 'local', controlled: true } };
  for (const node of mount(target, local))
    expect(node.jsonSchema).toHaveProperty('presentation', {
      inputType: 'local', required: true, controlled: true,
    });
});

it('keeps target keys omitted with undefined and takes a supplied object whole', () => {
  const inherited = { inputType: 'target', required: false, extension: 'kept' };
  const target = {
    presentation: {
      ...inherited, style: { color: 'red' }, FieldInputProps: { a: 1 }, errorMessages: { a: 'A' },
    },
  };
  const overrides = {
    style: { width: 2 }, FieldInputProps: { b: 2, a: undefined }, errorMessages: { b: 'B' },
  };
  const local = { presentation: { inputType: undefined, required: undefined, ...overrides } };
  for (const node of mount(target, local)) {
    const { presentation } = node.jsonSchema as { presentation: typeof overrides };
    expect(presentation).toStrictEqual({ ...inherited, ...overrides });
    expect(presentation.style).toBe(overrides.style);
    expect(presentation.FieldInputProps).toBe(overrides.FieldInputProps);
    expect(presentation.errorMessages).toBe(overrides.errorMessages);
    expect(Object.isFrozen(presentation)).toBe(true);
    expect(Object.isFrozen(overrides.style)).toBe(false);
  }
});

it('retains the input type when a reference supplies only required', () => {
  const target = { presentation: { inputType: 'target' } };
  for (const node of mount(target, { presentation: { required: true } }))
    expect(node.jsonSchema).toHaveProperty('presentation', { inputType: 'target', required: true });
});

it('borrows the sole supplier even when the other group contains only undefined', () => {
  const given = { presentation: { inputType: 'given' } };
  const absent = { presentation: { inputType: undefined } };
  for (const node of [...mount(given, absent), ...mount(absent, given)]) {
    const { presentation } = node.jsonSchema as { presentation: unknown };
    expect(presentation).toBe(given.presentation);
  }
});

it('resolves every key across a chain without forwarding discarded nested props', () => {
  const middle = { placeholder: 'middle' };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: {
        base: {
          type: 'string',
          presentation: { inputType: 'base', label: 'base', FieldInputProps: { color: 'red' } },
        },
        next: {
          $ref: '#/$defs/base',
          presentation: { inputType: 'middle', required: true, FieldInputProps: middle },
        },
      },
      properties: {
        field: {
          presentation: { inputType: 'local', required: false, FieldInputProps: undefined },
          $ref: '#/$defs/next',
        },
      },
    } as AuthoredSchema,
  }) as FieldNode;
  const field = root.find('/field')!;
  expect(field.jsonSchema).toHaveProperty('presentation', {
    inputType: 'local', label: 'base', required: false, FieldInputProps: middle,
  });
});

it('starts a new presentation after a non-object replaces a merged group', () => {
  const target = { presentation: { inputType: 'target' } };
  const local = {
    presentation: { required: true },
    allOf: [{ presentation: null }, { presentation: { controlled: true } }],
  };
  for (const node of mount(target, local))
    expect(node.jsonSchema).toHaveProperty('presentation', { controlled: true });
});

it('keeps a presentation through an undefined setting on either side', () => {
  const given = { presentation: { inputType: 'given' } };
  const absent = { presentation: undefined };
  for (const node of [...mount(given, absent), ...mount(absent, given)])
    expect(node.jsonSchema).toHaveProperty('presentation', given.presentation);
});
