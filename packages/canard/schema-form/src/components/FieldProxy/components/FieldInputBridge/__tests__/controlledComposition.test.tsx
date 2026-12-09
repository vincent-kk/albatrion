import * as React from 'react';
import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';
import type { FieldInputProps, JSONSchema } from '@/schema-form/types';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Draw the delivered value directly in the native input. */
function ValueInput({ value, onChange }: FieldInputProps<string>) {
  return (
    <input
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** Mount a field whose input rewrites its own accepted value. */
function mount(
  rule: 'injectTo' | 'derived' | 'strip' = 'injectTo',
  twoPositions = false,
  FieldInput = ValueInput,
) {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          text: {
            type: 'string',
            presentation: { controlled: true, FieldInput },
            controls:
              rule === 'derived'
                ? { derived: 'String((/text) ?? "").toUpperCase()' }
                : {
                    injectTo: (value) => ({
                      '.':
                        rule === 'strip'
                          ? String(value).replace(/\p{Ll}/gu, '')
                          : String(value).toUpperCase(),
                    }),
                  },
          },
        },
      }}
      defaultValue={{ text: 'AB' }}
      validationMode={ValidationMode.None}
    >
      <Form.Input path="/text" />
      {twoPositions && <Form.Input path="/text" />}
    </Form>,
  );
  const form = ref.current;
  const node = form?.findNode('/text');
  const [input, peer] = view.getAllByRole('textbox');
  if (!node || !form || !input) throw new Error('Expected a live textbox');
  input.focus();
  return { form, node, input, peer, view };
}

/** Send the complete string a native composition input emits. */
function edit(input: HTMLElement, value: string) {
  fireEvent.input(input, { target: { value } });
}

it.each(['injectTo', 'derived'] as const)(
  'keeps each preedit through a field’s own %s rewrite',
  (rule) => {
    const setNativeValue = vi.spyOn(HTMLInputElement.prototype, 'value', 'set');
    const { input, node, form, view } = mount(rule);
    fireEvent.compositionStart(input);
    for (const draft of ['ABcㅎ', 'ABc하', 'ABc한', 'ABc한ㄱ', 'ABc한글']) {
      setNativeValue.mockClear();
      edit(input, draft);
      expect(node.value).toBe(draft.toUpperCase());
      expect(input).toHaveProperty('value', draft);
      expect(setNativeValue).toHaveBeenCalledExactlyOnceWith(draft);
      expect(view.getByRole('textbox')).toBe(input);
      expect(document.activeElement).toBe(input);
    }
    fireEvent.compositionEnd(input, { data: 'c한글' });
    expect(form.getValue()).toEqual({ text: 'ABC한글' });
    expect(input).toHaveProperty('value', 'ABC한글');
    expect(view.getByRole('textbox')).toBe(input);
    expect(document.activeElement).toBe(input);
  },
);

it('delivers a rewrite immediately outside composition', () => {
  const { input, node, view } = mount();
  edit(input, 'ABc');
  expect(node.value).toBe('ABC');
  expect(input).toHaveProperty('value', 'ABC');
  expect(view.getByRole('textbox')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('keeps and releases a composing input’s own text through a portal', () => {
  const PortalInput = (props: FieldInputProps<string>) =>
    createPortal(<ValueInput {...props} />, document.body);
  const { input, node, view } = mount('injectTo', false, PortalInput);
  expect(view.container.contains(input)).toBe(false);
  fireEvent.compositionStart(input);
  edit(input, 'ABcか');
  expect(node.value).toBe('ABCか');
  expect(input).toHaveProperty('value', 'ABcか');
  fireEvent.compositionEnd(input);
  expect(input).toHaveProperty('value', 'ABCか');
  expect(view.getByRole('textbox')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('delivers a caller write immediately and accepts a later preedit', () => {
  const { input, node, view } = mount();
  fireEvent.compositionStart(input);
  edit(input, 'ABcㅎ');
  expect(input).toHaveProperty('value', 'ABcㅎ');
  act(() => node.setValue('SERVER'));
  expect(input).toHaveProperty('value', 'SERVER');
  edit(input, 'SERVERd한');
  expect(node.value).toBe('SERVERD한');
  expect(input).toHaveProperty('value', 'SERVERd한');
  fireEvent.compositionEnd(input);
  expect(input).toHaveProperty('value', 'SERVERD한');
  expect(view.getByRole('textbox')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('releases a held draft on reset even when the field reading stays equal', () => {
  const { input, node, form, view } = mount('strip');
  fireEvent.compositionStart(input);
  edit(input, 'ABa');
  expect(node.value).toBe('AB');
  expect(input).toHaveProperty('value', 'ABa');
  act(() => form.reset());
  expect(node.value).toBe('AB');
  expect(input).toHaveProperty('value', 'AB');
  expect(view.getByRole('textbox')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('holds text only at the composing emitter', () => {
  const { input, node, peer, view } = mount('injectTo', true);
  fireEvent.compositionStart(input);
  edit(input, 'ABcㅎ');
  expect(node.value).toBe('ABCㅎ');
  expect(input).toHaveProperty('value', 'ABcㅎ');
  expect(peer).toHaveProperty('value', 'ABCㅎ');
  fireEvent.compositionEnd(input);
  expect(input).toHaveProperty('value', 'ABCㅎ');
  expect(view.getAllByRole('textbox')).toEqual([input, peer]);
  expect(document.activeElement).toBe(input);
});

it('renders a rewritten emission even when the field reading stays equal', () => {
  const { input, node, view } = mount('strip');
  fireEvent.compositionStart(input);
  edit(input, 'ABa');
  expect(input).toHaveProperty('value', 'ABa');
  edit(input, 'ABab');
  expect(node.value).toBe('AB');
  expect(input).toHaveProperty('value', 'ABab');
  edit(input, 'AB');
  expect(input).toHaveProperty('value', 'AB');
  edit(input, 'ABa');
  expect(input).toHaveProperty('value', 'ABa');
  fireEvent.compositionEnd(input);
  expect(input).toHaveProperty('value', 'AB');
  expect(view.getByRole('textbox')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it.skipIf(!React.Activity)('releases held text on layout disconnect', () => {
  const schema: JSONSchema = {
    type: 'string',
    presentation: { controlled: true, FieldInput: ValueInput },
    controls: {
      injectTo: (value) => ({ '.': String(value).toUpperCase() }),
    },
  };
  const tree = (mode: 'visible' | 'hidden') => (
    <React.Activity mode={mode}>
      <Form jsonSchema={schema} defaultValue="AB" />
    </React.Activity>
  );
  const view = render(tree('visible'));
  const input = view.getByRole('textbox');
  fireEvent.compositionStart(input);
  edit(input, 'ABc');
  expect(input).toHaveProperty('value', 'ABc');
  view.rerender(tree('hidden'));
  view.rerender(tree('visible'));
  expect(view.getByRole('textbox')).toBe(input);
  expect(input).toHaveProperty('value', 'ABC');
});
