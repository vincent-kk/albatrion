import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';
import type { JSONSchema } from '@/schema-form/types';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('keeps the controlled built-in draft until the Korean composition ends', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'string',
        presentation: { controlled: true },
        controls: {
          injectTo: (value) => ({ '.': String(value).toUpperCase() }),
        },
      }}
      defaultValue="AB"
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByRole('textbox');
  if (!(input instanceof HTMLInputElement))
    throw new Error('Expected a native text input');
  input.focus();
  fireEvent.compositionStart(input);
  const setValue = vi.spyOn(input, 'value', 'set');
  for (const text of ['abㅎ', 'ab하', 'ab한', 'ab한ㄱ', 'ab한그', 'ab한글']) {
    fireEvent.input(input, { target: { value: text } });
    expect(input.value).toBe(text);
    expect(setValue).not.toHaveBeenCalled();
    expect(ref.current?.getValue()).toBe(text.toUpperCase());
  }
  fireEvent.compositionEnd(input, { data: '한글' });
  expect(view.getByRole('textbox')).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(ref.current?.getValue()).toBe('AB한글');
  expect(input.value).toBe('AB한글');
  expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4]);
});

/** Numeric and date controls can receive a caller reading while handling native input. */
const nativeCases: {
  schema: JSONSchema;
  initial: string | number;
  draft: string;
  reading: string | number;
}[] = [
  { schema: { type: 'number' }, initial: 2, draft: '3', reading: 7 },
  {
    schema: { type: 'string', format: 'date' },
    initial: '2025-01-01',
    draft: '2026-02-02',
    reading: '2027-03-03',
  },
];

it.each(nativeCases)(
  'holds the native $schema.type draft until the composition ends',
  ({ schema, initial, draft, reading }) => {
    const ref = createRef<FormHandle>();
    const view = render(
      <Form
        ref={ref}
        jsonSchema={{ ...schema, presentation: { controlled: true } }}
        defaultValue={initial}
        validationMode={ValidationMode.None}
      />,
    );
    const input = view.container.querySelector('input');
    if (!input) throw new Error('Expected the built-in native input');
    fireEvent.compositionStart(input);
    fireEvent.input(input, { target: { value: draft } });
    act(() => ref.current?.setValue(reading));
    expect(input.value).toBe(draft);
    expect(ref.current?.getValue()).toBe(reading);
    fireEvent.compositionEnd(input);
    expect(view.container.querySelector('input')).toBe(input);
    expect(input.value).toBe(String(reading));
  },
);
