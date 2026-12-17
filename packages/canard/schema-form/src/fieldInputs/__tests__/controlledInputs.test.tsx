import * as React from 'react';
import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import type { JSONSchema } from '@/schema-form/types';

afterEach(cleanup);

/** Native display values for the three built-in inputs that honor the declaration. */
const inputs = [
  ['string', { type: 'string' }, 'AB', 'SET', 'RULE'],
  ['number', { type: 'number' }, 2, 4, 6],
  [
    'date',
    { type: 'string', format: 'date' },
    '2026-01-01',
    '2026-02-02',
    '2026-03-03',
  ],
] as const satisfies readonly (readonly [
  string,
  JSONSchema,
  string | number,
  string | number,
  string | number,
])[];

it.each(inputs)(
  'updates the same focused %s input on write, reset and reaction',
  (_, schema, initial, written, reacted) => {
    const ref = createRef<FormHandle>();
    const view = render(
      <Form
        ref={ref}
        jsonSchema={{
          type: 'object',
          properties: {
            target: { ...schema, presentation: { controlled: true } },
            trigger: {
              type: 'boolean',
              controls: {
                injectTo: (value) =>
                  value === true ? { '../target': reacted } : {},
              },
            },
          },
        }}
        defaultValue={{ target: initial }}
      />,
    );
    const readInput = () =>
      view.container.querySelector<HTMLInputElement>('input[name="target"]');
    const input = readInput();
    const form = ref.current;
    const node = form?.findNode('/target');
    const trigger = form?.findNode('/trigger');
    if (!input || !form || !node || !trigger)
      throw new Error('Expected live fields');
    input.focus();

    act(() => node.setValue(written));
    expect(readInput()).toBe(input);
    expect(input).toHaveProperty('value', String(written));
    expect(document.activeElement).toBe(input);

    act(() => form.reset());
    expect(readInput()).toBe(input);
    expect(input).toHaveProperty('value', String(initial));
    expect(document.activeElement).toBe(input);

    act(() => trigger.setValue(true));
    expect(node.value).toBe(reacted);
    expect(readInput()).toBe(input);
    expect(input).toHaveProperty('value', String(reacted));
    expect(document.activeElement).toBe(input);
  },
);

it.skipIf(!React.Activity).each(inputs)(
  'keeps the current %s value across Activity reveal',
  (_, schema, initial, written) => {
    const Activity = React.Activity;
    if (!Activity) throw new Error('Expected Activity in React 19');
    const ref = createRef<FormHandle>();
    const jsonSchema: JSONSchema = {
      ...schema,
      presentation: { controlled: true },
    };
    const tree = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <Form ref={ref} jsonSchema={jsonSchema} defaultValue={initial} />
      </Activity>
    );
    const view = render(tree('visible'));
    const input = view.container.querySelector('input');
    const node = ref.current?.node;
    if (!input || !node) throw new Error('Expected a live input');
    view.rerender(tree('hidden'));
    act(() => node.setValue(written));
    view.rerender(tree('visible'));
    expect(view.container.querySelector('input')).toBe(input);
    expect(input.value).toBe(String(written));
  },
);

it('restores an equal rewritten string on the same input', () => {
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
      defaultValue="ABA"
    />,
  );
  const input = view.getByRole('textbox');
  input.focus();
  fireEvent.input(input, { target: { value: 'ABa' } });
  expect(ref.current?.getValue()).toBe('ABA');
  expect(input).toHaveProperty('value', 'ABA');
  expect(view.getByRole('textbox')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('accepts a complete fraction after the first digit', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'number', presentation: { controlled: true } }}
    />,
  );
  const input = view.getByRole('spinbutton');
  fireEvent.input(input, { target: { value: '1' } });
  expect(ref.current?.getValue()).toBe(1);
  // jsdom sanitizes "1." to empty; the typing matrix exercises the native draft.
  fireEvent.input(input, { target: { value: '1.5' } });
  expect(ref.current?.getValue()).toBe(1.5);
  expect(input).toHaveProperty('value', '1.5');
});

it('falls back from a native controlled date to text until remount', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'string',
        format: 'date',
        presentation: { controlled: true },
      }}
      defaultValue="2026-01-01"
    />,
  );
  const input = view.container.querySelector('input');
  const form = ref.current;
  const node = form?.node;
  if (!input || !form || !node) throw new Error('Expected a live date input');
  input.focus();
  expect(input.type).toBe('date');
  act(() => node.setValue('invalid'));
  expect(input.type).toBe('text');
  expect(input.value).toBe('invalid');
  expect(document.activeElement).toBe(input);
  act(() => form.reset());
  expect(input.type).toBe('text');
  expect(input.value).toBe('2026-01-01');
  expect(view.container.querySelector('input')).toBe(input);
  act(() => form.remount(''));
  const remounted = view.container.querySelector('input');
  expect(remounted).not.toBe(input);
  expect(remounted?.type).toBe('date');
});
