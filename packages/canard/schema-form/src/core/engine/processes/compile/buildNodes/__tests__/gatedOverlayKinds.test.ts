import { expect, it } from 'vitest';

import { FormErrorCode } from '../../../../../../errors';
import { blueprint } from '../../blueprint';
import type { BlueprintSchema } from '../../../../structures/blueprint';

/** Admission is independent of the overlay that contributes an option or title. */
const base = {
  type: 'object',
  controls: { active: '/show' },
  properties: { x: { type: 'number' } },
} satisfies BlueprintSchema;

/** A root-level gate selects contributions independently of the property's admission. */
const edit = { controls: { active: './edit' } };

/** Common typed declarations used in the reference forms. */
const flags = { show: { type: 'boolean' }, edit: { type: 'boolean' } } as const;

it.each([
  {
    name: 'an option-only terminal veto',
    schema: {
      properties: { ...flags, p: base },
      allOf: [{ ...edit, properties: { p: { options: { terminal: false } } } }],
    },
    kind: 'object',
  },
  {
    name: 'a title-only property overlay',
    schema: {
      properties: { ...flags, p: base },
      allOf: [{ ...edit, properties: { p: { title: 'Edited' } } }],
    },
    kind: 'object',
  },
  {
    name: 'a base in a separate gated allOf',
    schema: {
      properties: flags,
      allOf: [
        { controls: { active: './show' }, properties: { p: base } },
        { ...edit, properties: { p: { title: 'Edited' } } },
      ],
    },
    kind: 'object',
  },
  {
    name: 'a title-only then property',
    schema: {
      properties: { ...flags, p: base },
      if: { properties: { edit: { const: true } }, required: ['edit'] },
      then: { properties: { p: { title: 'Edited' } } },
    },
    kind: 'object',
  },
  {
    name: 'a title-only items overlay',
    schema: {
      properties: {
        ...flags,
        p: {
          type: 'array',
          items: { type: 'number', controls: { active: '/show' } },
          allOf: [
            { controls: { active: '/edit' }, items: { title: 'Edited' } },
          ],
        },
      },
    },
    kind: 'number',
    isItem: true,
  },
  {
    name: 'a title-only overlay on an array',
    schema: {
      properties: {
        ...flags,
        p: {
          type: 'array',
          controls: { active: '/show' },
          items: { type: 'number' },
        },
      },
      allOf: [{ ...edit, properties: { p: { title: 'Edited' } } }],
    },
    kind: 'array',
  },
  {
    name: 'a reference holder with its own gate',
    schema: {
      $defs: { target: base },
      properties: {
        ...flags,
        p: { $ref: '#/$defs/target', controls: { active: '/show' } },
      },
      allOf: [{ ...edit, properties: { p: { title: 'Edited' } } }],
    },
    kind: 'object',
  },
] satisfies readonly {
  name: string;
  schema: BlueprintSchema;
  kind: 'object' | 'array' | 'number';
  isItem?: true;
}[])('uses the reference kind for $name', ({ schema, kind, isItem }) => {
  const { root } = blueprint({ type: 'object', ...schema });
  const property = root.childEntries.find(({ name }) => name === 'p')?.node;
  expect((isItem ? property?.item : property)?.kind).toBe(kind);
});

it('rejects a gated address when every declaration is typeless', () => {
  expect(() =>
    blueprint({
      type: 'object',
      properties: flags,
      allOf: [{ ...edit, properties: { p: { title: 'Edited' } } }],
    }),
  ).toThrow(expect.objectContaining({ code: FormErrorCode.UnknownJsonSchema }));
});
