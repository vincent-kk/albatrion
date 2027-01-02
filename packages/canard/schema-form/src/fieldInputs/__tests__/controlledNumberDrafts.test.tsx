import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { FieldNodeState, ValidationMode } from '@/schema-form/core';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/**
 * Mount a controlled number input and simulate the browser's unreadable display.
 * @param defaultValue - Number loaded into the field, or undefined for an empty field.
 */
function mount(defaultValue?: number) {
  const setNativeValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  if (!setNativeValue) throw new Error('Expected a native input value setter');
  const valueWrites = vi.spyOn(HTMLInputElement.prototype, 'value', 'set');
  const ref = createRef<FormHandle>();
  const schema = {
    type: 'number',
    presentation: { controlled: true },
  } as const;
  const tree = (readOnly: boolean) => (
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={defaultValue}
      readOnly={readOnly}
      validationMode={ValidationMode.None}
    />
  );
  const view = render(tree(false));
  const input = view.container.querySelector('input');
  const node = ref.current?.node;
  if (!input || !node) throw new Error('Expected a live number input');
  const validity = { badInput: false };
  Object.defineProperty(input, 'validity', { value: validity });
  input.focus();

  return {
    input,
    node,
    valueWrites,
    inputBadDraft() {
      validity.badInput = true;
      setNativeValue.call(input, '');
      valueWrites.mockClear();
      fireEvent.input(input);
    },
    inputNumber(value: string) {
      validity.badInput = false;
      fireEvent.input(input, { target: { value } });
    },
    rerender() {
      view.rerender(tree(true));
    },
  };
}

it('leaves a bad draft alone until it becomes a readable number', () => {
  const { input, node, valueWrites, inputBadDraft, inputNumber } = mount(42);
  expect(input.value).toBe('42');
  inputBadDraft();
  expect(node.value).toBe(42);
  expect(node.state[FieldNodeState.Edited]).toBeUndefined();
  expect(valueWrites).not.toHaveBeenCalled();
  expect(input.value).toBe('');

  inputNumber('-3');
  expect(node.value).toBe(-3);
  expect(node.state[FieldNodeState.Edited]).toBe(true);
  expect(input.value).toBe('-3');
});

it('retires the draft when the field value changes, even if it later returns', () => {
  const { input, node, inputBadDraft } = mount(42);
  inputBadDraft();
  expect(input.value).toBe('');

  act(() => node.setValue(7));
  expect(input.value).toBe('7');
  act(() => node.setValue(42));
  expect(input.value).toBe('42');
});

it('restores the field value on blur and keeps it on a later render', () => {
  const { input, node, inputBadDraft, rerender } = mount(42);
  inputBadDraft();
  expect(input.value).toBe('');

  fireEvent.blur(input);
  expect(node.value).toBe(42);
  expect(input.value).toBe('42');
  rerender();
  expect(input.readOnly).toBe(true);
  expect(input.value).toBe('42');
});

it('clears an unreadable draft on blur when the field is empty', () => {
  const { input, node, valueWrites, inputBadDraft } = mount();
  inputBadDraft();
  expect(node.value).toBeUndefined();
  expect(input.value).toBe('');
  valueWrites.mockClear();

  fireEvent.blur(input);
  expect(valueWrites).toHaveBeenCalledWith('');
  expect(node.value).toBeUndefined();
});
