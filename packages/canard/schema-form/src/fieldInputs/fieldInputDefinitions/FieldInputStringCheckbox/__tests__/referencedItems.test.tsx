import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';

afterEach(cleanup);

it('takes a list whose rows get their choices from a reference', () => {
  render(
    <Form
      jsonSchema={{
        type: 'object',
        properties: {
          colors: {
            type: 'array',
            presentation: { inputType: 'checkbox' },
            items: { $ref: '#/$defs/Color' },
          },
        },
        $defs: { Color: { type: 'string', enum: ['red', 'blue'] } },
      }}
      defaultValue={{ colors: ['blue'] }}
      validationMode={ValidationMode.None}
    />,
  );
  const boxes = screen.getAllByRole<HTMLInputElement>('checkbox');
  expect(boxes.map(({ checked }) => checked)).toEqual([false, true]);
});
