import { createRef } from 'react';

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';

import * as refresh from '../utils/applyOwnInputRefresh';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('applies an own request only at the input that emitted it', () => {
  const apply = vi.spyOn(refresh, 'applyOwnInputRefresh');
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          text: {
            type: 'string',
            controls: {
              injectTo: (value) => ({ '.': String(value).toUpperCase() }),
            },
          },
        },
      }}
      defaultValue={{ text: 'AB' }}
      validationMode={ValidationMode.None}
    >
      <Form.Input path="/text" />
      <Form.Input path="/text" />
    </Form>,
  );
  const inputs = view.getAllByRole('textbox');
  expect(inputs).toHaveLength(2);
  fireEvent.change(inputs[0], { target: { value: 'abc' } });
  expect(ref.current?.getValue()).toEqual({ text: 'ABC' });
  expect(
    view.getAllByRole('textbox').map((input) => Reflect.get(input, 'value')),
  ).toEqual(['ABC', 'ABC']);
  expect(apply).toHaveBeenCalledTimes(1);
});
