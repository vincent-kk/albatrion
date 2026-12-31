import { expect, it } from 'vitest';

import type { JSONSchema } from '@/schema-form';
import { ValidationMode } from '@/schema-form';

import { renderForm } from '../renderForm';

const number = { type: 'number' } as const;
const fields = { properties: { x: number } } as const;

it.each<[string, JSONSchema, 0 | 1]>([
  [
    'literals',
    {
      enum: [5, 6],
      allOf: [{ ...fields, controls: { active: '/turn === 1' } }],
    } as unknown as JSONSchema,
    0,
  ],
  [
    'a type under a condition',
    {
      allOf: [{ ...number, controls: { active: '/turn === 1' } }, fields],
    } as unknown as JSONSchema,
    1,
  ],
])(
  'shows an input for the value of %s while no fields apply, and those of the object once they do',
  async (_, p, whole) => {
    const form = await renderForm(
      { type: 'object', properties: { turn: number, p } } as JSONSchema,
      {
        defaultValue: { turn: whole, p: 5 },
        validationMode: ValidationMode.None,
      },
    );
    try {
      expect(form.field('/p')).toMatchObject({ type: 'number', value: '5' });
      expect(form.field('/p/x')).toBeNull();
      await form.setValue({ turn: 1 - whole, p: { x: 7 } });
      expect(form.field('/p/x')).toMatchObject({ type: 'number', value: '7' });
    } finally {
      form.unmount();
    }
  },
);
