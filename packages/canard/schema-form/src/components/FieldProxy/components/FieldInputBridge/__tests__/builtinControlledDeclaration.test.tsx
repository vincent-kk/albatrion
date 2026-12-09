import type { ComponentType } from 'react';

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form } from '@/schema-form/components/Form';
import { FieldInputDateFormatDefinition } from '@/schema-form/fieldInputs/fieldInputDefinitions/FieldInputDateFormat';
import { FieldInputNumberDefinition } from '@/schema-form/fieldInputs/fieldInputDefinitions/FieldInputNumber';
import { FieldInputStringDefinition } from '@/schema-form/fieldInputs/fieldInputDefinitions/FieldInputString';
import type { FieldInputProps, JSONSchema } from '@/schema-form/types';

import { resolveControlled } from '../utils/resolveControlled';

afterEach(cleanup);

it.each([
  ['true', true],
  ['false', false],
  ['undefined', undefined],
  ['non-boolean', 'true'],
])(
  'uses native controlled comparison exactly when the bridge resolves %s as controlled',
  (_, authored) => {
    const presentation: NonNullable<JSONSchema['presentation']> = {};
    Object.defineProperty(presentation, 'controlled', {
      enumerable: true,
      value: authored,
    });
    const withDeclaration =
      <Props extends FieldInputProps>(Input: ComponentType<Props>) =>
      (props: Props) => (
        <Input {...props} jsonSchema={{ ...props.jsonSchema, presentation }} />
      );
    // The blueprint rejects non-booleans, so exercise the readers at the prop boundary.
    const definitions = [
      {
        ...FieldInputDateFormatDefinition,
        Component: withDeclaration(FieldInputDateFormatDefinition.Component),
      },
      {
        ...FieldInputNumberDefinition,
        Component: withDeclaration(FieldInputNumberDefinition.Component),
      },
      {
        ...FieldInputStringDefinition,
        Component: withDeclaration(FieldInputStringDefinition.Component),
      },
    ];
    const view = render(
      <Form
        readOnly
        fieldInputDefinitions={definitions}
        jsonSchema={{
          type: 'object',
          properties: {
            text: { type: 'string' },
            number: { type: 'number' },
            date: { type: 'string', format: 'date' },
          },
        }}
        defaultValue={{ text: 'a', number: 1, date: '2026-01-01' }}
      />,
    );
    const isControlled = resolveControlled(undefined, authored) === true;
    for (const [name, initial, edited] of [
      ['text', 'a', 'b'],
      ['number', '1', '2'],
      ['date', '2026-01-01', '2026-02-02'],
    ]) {
      const input = view.container.querySelector<HTMLInputElement>(
        `input[name="${name}"]`,
      );
      if (!input) throw new Error(`Expected the ${name} input`);
      fireEvent.input(input, { target: { value: edited } });
      expect(input.value).toBe(isControlled ? initial : edited);
    }
  },
);
