import '@testing-library/jest-dom';
import { act } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { JSONSchema } from '@/schema-form';

import { renderForm } from '../renderForm';

/**
 * The validator receives the published output. Accepted null reaches the
 * composition keywords, and an empty optional branch can be omitted.
 */
describe('nullable.object-validation.render — validity of a preserved null is the schema’s decision', () => {
  const branches: readonly JSONSchema[] = [
    {
      controls: { active: "./kind === 'a'" },
      properties: { aValue: { type: 'string' } },
    },
    {
      controls: { active: "./kind === 'b'" },
      properties: { bValue: { type: 'string' } },
    },
  ];
  const target = (composition: 'oneOf' | 'anyOf'): JSONSchema => ({
    type: 'object',
    properties: {
      target: {
        type: ['object', 'null'],
        properties: { kind: { type: 'string', enum: ['a', 'b'] } },
        [composition]: branches,
      },
    },
  });

  it('reports the oneOf error a validator gives for null: properties-only branches all match it', async () => {
    const form = await renderForm(target('oneOf'), {
      defaultValue: { target: null },
      validator: true,
    });

    expect(form.getValue()).toEqual({ target: null });
    const errors = await form.validate();
    expect(errors.map((error) => [error.dataPath, error.keyword])).toEqual([
      ['/target', 'oneOf'],
    ]);
  });

  it('validates clean with anyOf, which null satisfies', async () => {
    const form = await renderForm(target('anyOf'), {
      defaultValue: { target: null },
      validator: true,
    });

    expect(form.getValue()).toEqual({ target: null });
    expect(await form.validate()).toEqual([]);
  });

  it.each([
    ['object', { type: 'object', properties: { a: { type: 'string' } } }],
    ['array', { type: 'array', items: { type: 'string' } }],
  ] as const)(
    'validates the omitted output of a non-nullable %s written as null',
    async (_kind, field) => {
      const form = await renderForm(
        { type: 'object', properties: { field } },
        { validator: true },
      );

      await act(async () => form.node('/field')!.setValue(null));
      await form.flush();

      expect(form.node('/field')!.value).toBeUndefined();
      expect(form.lastValue()).toEqual(undefined);
      const errors = await form.validate();
      expect(errors.map((error) => [error.dataPath, error.keyword])).toEqual(
        [],
      );
    },
  );
});
