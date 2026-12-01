import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import {
  type FieldInputDefinition,
  type FieldInputProps,
  Form,
  type FormHandle,
  type JSONSchema,
  ValidationMode,
} from '../../index';

afterEach(cleanup);

/** Show exactly the reading delivered by the bridge. */
const NumberReading = ({ value, misfit, onChange }: FieldInputProps) => (
  <input
    aria-label="Delivered reading"
    aria-invalid={misfit || undefined}
    value={String(value ?? '')}
    onChange={({ target }) =>
      onChange(target.value === '' ? undefined : Number(target.value))
    }
  />
);

/** Keep the same controlled bridge instance as the effective kinds change. */
const numberReadingDefinition: FieldInputDefinition = {
  Component: NumberReading,
  controlled: true,
  test: ({ path }) => path === '/field',
};

/** A retained union that can reveal the original spelling by widening. */
const readingSchema = {
  type: 'object',
  properties: {
    narrow: { type: 'boolean' },
    field: {
      type: ['number', 'string'],
      allOf: [{ controls: { active: '#/narrow' }, type: 'number' }],
    },
  },
} satisfies JSONSchema;

it('delivers rejection, recovery, conversion and the original spelling to one mounted input', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={readingSchema}
      defaultValue={{ narrow: true, field: 2 }}
      fieldInputDefinitions={[numberReadingDefinition]}
      validationMode={ValidationMode.None}
      onError={() => {}}
    />,
  );
  const field = ref.current!.findNode('/field')!;
  const input = view.getByLabelText('Delivered reading');
  input.focus();

  const unread = { wrong: true };
  act(() => field.setValue(unread));
  expect(field.source).toEqual(unread);
  expect(field.value).toBeUndefined();
  expect(field.isMisfit).toBe(true);
  expect(input).toHaveProperty('value', '');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(view.getByLabelText('Delivered reading')).toBe(input);
  expect(document.activeElement).toBe(input);

  fireEvent.change(input, { target: { value: '7' } });
  expect(field.source).toBe(7);
  expect(field.value).toBe(7);
  expect(field.isMisfit).toBe(false);
  expect(input).toHaveProperty('value', '7');
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  expect(view.getByLabelText('Delivered reading')).toBe(input);
  expect(document.activeElement).toBe(input);

  act(() => field.setValue('3'));
  expect(field.source).toBe('3');
  expect(field.value).toBe(3);
  expect(field.isMisfit).toBe(false);
  expect(input).toHaveProperty('value', '3');
  expect(view.getByLabelText('Delivered reading')).toBe(input);
  expect(document.activeElement).toBe(input);

  act(() => ref.current!.findNode('/narrow')!.setValue(false));
  expect(ref.current!.findNode('/field')).toBe(field);
  expect(field.value).toBe('3');
  expect(field.isMisfit).toBe(false);
  expect(input).toHaveProperty('value', '3');
  expect(view.getByLabelText('Delivered reading')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('loads a rejected source without replacing the controlled input', () => {
  const ref = createRef<FormHandle>();
  const rejected = { narrow: true, field: { wrong: true } };
  const view = render(
    <Form
      ref={ref}
      jsonSchema={readingSchema}
      defaultValue={rejected}
      fieldInputDefinitions={[numberReadingDefinition]}
      validationMode={ValidationMode.None}
      onError={() => {}}
    />,
  );
  const field = ref.current!.findNode('/field')!;
  const input = view.getByLabelText('Delivered reading');
  input.focus();
  fireEvent.change(input, { target: { value: '4' } });
  expect(field.value).toBe(4);
  act(() => ref.current!.reset());

  expect(ref.current!.findNode('/field')).toBe(field);
  expect(field.source).toEqual(rejected.field);
  expect(field.value).toBeUndefined();
  expect(field.isMisfit).toBe(true);
  expect(input).toHaveProperty('value', '');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(view.getByLabelText('Delivered reading')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('keeps the native number editor focused through decimal and minus keystrokes', async () => {
  const user = userEvent.setup();
  const ref = createRef<FormHandle>();
  const emit = vi.fn();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'object', properties: { field: { type: 'number' } } }}
      validationMode={ValidationMode.None}
    >
      <Form.Render path="/field">
        {({ Input, node }) => (
          <Input
            onChange={(value) => {
              emit(value);
              node?.setValue(value);
            }}
          />
        )}
      </Form.Render>
    </Form>,
  );
  const field = ref.current!.findNode('/field')!;
  const input = view.getByRole('spinbutton');
  input.focus();

  for (const [keys, domValue, reading, emissions] of [
    ['1', '1', 1, [[1]]],
    ['.', '1', 1, []],
    ['5', '1.5', 1.5, [[1.5]]],
    ['{Backspace}{Backspace}{Backspace}', '', undefined, [[1], [undefined]]],
    ['-', '', undefined, []],
  ] as const) {
    emit.mockClear();
    await user.keyboard(keys);
    expect(emit.mock.calls).toEqual(emissions);
    expect(field.value).toBe(reading);
    expect(field.source).toBe(reading);
    expect(field.isMisfit).toBe(false);
    expect(input).toHaveProperty('value', domValue);
    expect(view.getByRole('spinbutton')).toBe(input);
    expect(document.activeElement).toBe(input);
  }
});

it('keeps a native number input on a whole write with the same reading and refreshes it when the reading changes', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'object', properties: { field: { type: 'number' } } }}
      validationMode={ValidationMode.None}
      onError={() => {}}
    />,
  );
  const root = ref.current!.node!;
  const field = ref.current!.findNode('/field')!;
  const input = view.getByRole('spinbutton');
  input.focus();

  act(() => root.setValue({ field: 'invalid' }));
  expect(root.find('/field')).toBe(field);
  expect([field.source, field.value, field.isMisfit]).toEqual([
    'invalid',
    undefined,
    true,
  ]);
  expect(view.getByRole('spinbutton')).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(input).toHaveProperty('value', '');
  expect(input.getAttribute('aria-invalid')).toBe('true');

  fireEvent.change(input, { target: { value: '4' } });
  expect(view.getByRole('spinbutton')).toBe(input);
  expect(field.value).toBe(4);

  act(() => root.setValue({ field: 'invalid' }));
  expect(root.find('/field')).toBe(field);
  expect([field.source, field.value, field.isMisfit]).toEqual([
    'invalid',
    undefined,
    true,
  ]);
  const refreshed = view.getByRole('spinbutton');
  expect(refreshed).not.toBe(input);
  expect(refreshed).toHaveProperty('value', '');
  expect(refreshed.getAttribute('aria-invalid')).toBe('true');
});
