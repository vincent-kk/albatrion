import { within } from '@testing-library/react';
import { expect, it } from 'vitest';

import type { FieldInputProps, JSONSchema } from '@/schema-form';
import { ValidationMode } from '@/schema-form';

import { renderForm } from '../renderForm';

/** The object route declares a named child at the shared address. */
const object = {
  type: 'object',
  properties: { x: { type: 'number' } },
} satisfies JSONSchema;

/** The array route declares positions at the shared address. */
const array = {
  type: 'array',
  items: { type: 'number' },
} satisfies JSONSchema;

/**
 * Mark the selected array input and render the input slots supplied by Form.
 * @param props - The rendered children of the array branch
 * @returns The array input's identifiable DOM
 */
const ArrayInput = ({ children }: FieldInputProps) => (
  <div data-testid="shared-array-input">{children}</div>
);

/**
 * Mark the selected object input and render its child slots.
 * @param props - The rendered children of the object branch
 * @returns The object input's identifiable DOM
 */
const ObjectInput = ({ children }: FieldInputProps) => (
  <div data-testid="shared-object-input">{children}</div>
);

it.each(['object', 'array'] as const)(
  'renders the %s input when its declaration is selected first',
  async (first) => {
    const schema = {
      type: 'object',
      properties: { on: { type: 'boolean' } },
      allOf: (first === 'object' ? [object, array] : [array, object]).map(
        (shared) => ({
          controls: { active: './on' },
          properties: { shared },
        }),
      ),
    } satisfies JSONSchema;
    const form = await renderForm(schema, {
      defaultValue: { on: true, shared: [] },
      validationMode: ValidationMode.None,
      fieldInputDefinitions: [
        { test: { type: 'array', path: '/shared' }, Component: ArrayInput },
        { test: { type: 'object', path: '/shared' }, Component: ObjectInput },
      ],
    });
    try {
      expect(
        within(form.container).getByTestId(`shared-${first}-input`),
      ).toBeTruthy();
    } finally {
      form.unmount();
    }
  },
);
