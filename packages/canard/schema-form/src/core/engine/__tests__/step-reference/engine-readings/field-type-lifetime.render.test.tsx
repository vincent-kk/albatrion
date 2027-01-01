import { createRef, useEffect } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form } from '@/schema-form/components/Form';
import type { FormHandle } from '@/schema-form/components/Form';
import type { FieldInputProps, JSONSchema } from '@/schema-form/types';

import { ValidationMode } from '../../../foundations/types/state';
import { step } from '../step';

afterEach(cleanup);

it.each(['replace', 'refine', 'show'] as const)(
  'compares input identity across %s',
  (change) => {
    const visible = { visible: '../visible' };
    const schema = {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        visible: { type: 'boolean' },
        facet: { type: 'boolean' },
      },
      controls: { discriminator: 'kind' },
      oneOf: [
        {
          properties: {
            kind: { const: 'a' },
            v: { type: 'string', controls: visible },
          },
        },
        {
          properties: {
            kind: { const: 'b' },
            v: { type: 'number', default: 7, controls: visible },
          },
        },
      ],
      allOf: [
        {
          controls: { active: './facet' },
          properties: { v: { type: 'string', minLength: 2 } },
        },
      ],
    } satisfies JSONSchema;
    const ref = createRef<FormHandle>();
    let mounted = 0;
    let removed = 0;
    const Input = ({ value, onChange }: FieldInputProps) => {
      useEffect(() => {
        mounted++;
        return () => {
          removed++;
        };
      }, []);
      return (
        <input
          aria-label="value"
          value={String(value ?? '')}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      );
    };
    const value = { kind: 'a', visible: true, facet: false, v: 'abc' };
    let reference = step(schema, undefined, { kind: 'load', value });
    const view = render(
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={value}
        validationMode={ValidationMode.None}
        fieldInputMap={{ '/v': Input }}
      />,
    );
    const field = () => {
      const input = view.getByRole('textbox', { name: 'value' });
      if (!(input instanceof HTMLInputElement))
        throw new Error('Expected the field input');
      return input;
    };
    const first = field();
    const node = ref.current!.findNode('/v')!;
    const initialMounted = mounted;
    const initialRemoved = removed;
    const write = (path: string, value: unknown) => {
      act(() => ref.current!.findNode(path)!.setValue(value));
      reference = step(schema, reference.state, { path, value });
      const output = reference.readings.get('')?.output as Record<
        string,
        unknown
      >;
      // Under its new type the field keeps the text it cannot read and takes no default. Only waves work this way.
      if (output.kind === 'b') delete output.v;
      expect(ref.current!.getValue()).toEqual(output);
    };
    act(() => first.focus());
    if (change === 'refine') {
      fireEvent.change(first, { target: { value: 'abcd' } });
      reference = step(schema, reference.state, { path: '/v', value: 'abcd' });
      first.setSelectionRange(1, 3);
      write('/facet', true);
      expect(field()).toBe(first);
      expect(document.activeElement).toBe(first);
      expect([first.selectionStart, first.selectionEnd, first.value]).toEqual([
        1,
        3,
        'abcd',
      ]);
      expect(ref.current!.findNode('/v')).toBe(node);
      expect([mounted - initialMounted, removed - initialRemoved]).toEqual([
        0, 0,
      ]);
      return;
    }
    if (change === 'show') {
      write('/visible', false);
      expect(view.queryByLabelText('value')).toBeNull();
      expect(ref.current!.findNode('/v')).toBe(node);
      expect(node.value).toBe('abc');
      write('/visible', true);
      expect(field()).not.toBe(first);
      expect(field().value).toBe('abc');
      expect(ref.current!.findNode('/v')).toBe(node);
      expect([mounted - initialMounted, removed - initialRemoved]).toEqual([
        1, 1,
      ]);

      write('/visible', false);
      write('/kind', 'b');
      expect(view.queryByLabelText('value')).toBeNull();
      expect(ref.current!.findNode('/v')).not.toBe(node);
      expect(ref.current!.findNode('/v')?.value).toBeUndefined();
      write('/visible', true);
      expect(field().value).toBe('');
      expect([mounted - initialMounted, removed - initialRemoved]).toEqual([
        2, 2,
      ]);
      return;
    }
    write('/kind', 'b');
    expect(field()).not.toBe(first);
    expect(first.isConnected).toBe(false);
    expect(field().value).toBe('');
    expect(ref.current!.findNode('/v')).not.toBe(node);
    expect([mounted - initialMounted, removed - initialRemoved]).toEqual([
      1, 1,
    ]);
  },
);

it('keeps focus and selection while a branch-only discriminator is unmatched', () => {
  const schema = {
    type: 'object',
    controls: { discriminator: 'kind' },
    oneOf: [
      { properties: { kind: { const: 'alpha' } } },
      { properties: { kind: { const: 'beta' } } },
    ],
  } satisfies JSONSchema;
  const ref = createRef<FormHandle>();
  const Input = ({ value, onChange }: FieldInputProps) => (
    <input
      aria-label="kind"
      value={String(value ?? '')}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ kind: 'alpha' }}
      validationMode={ValidationMode.None}
      fieldInputMap={{ '/kind': Input }}
    />,
  );
  const input = view.getByRole('textbox', { name: 'kind' });
  if (!(input instanceof HTMLInputElement))
    throw new Error('Expected the tag input');
  const key = ref.current?.findNode('/kind');
  expect(key?.type).toBe('string');
  act(() => input.focus());
  const writeValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;
  if (!writeValue) throw new Error('Expected a native input value setter');
  writeValue.call(input, 'al?ha');
  input.setSelectionRange(2, 3);
  fireEvent.input(input);
  expect(view.getByRole('textbox', { name: 'kind' })).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(ref.current?.findNode('/kind')).toBe(key);
  expect(key?.value).toBe('al?ha');
  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 3]);
  fireEvent.change(input, { target: { value: 'alpha' } });
  expect(view.getByRole('textbox', { name: 'kind' })).toBe(input);
  expect(document.activeElement).toBe(input);
  expect(ref.current?.findNode('/kind')).toBe(key);
  expect(key?.value).toBe('alpha');
});

it('keeps the focus and the selection while a condition takes one of the types of a field away', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      p: {
        type: ['object', 'number', 'string'],
        allOf: [{ type: ['object', 'number'], controls: { active: '../on' } }],
      },
    },
  } satisfies JSONSchema;
  const ref = createRef<FormHandle>();
  const Input = ({ value }: FieldInputProps) => (
    <input aria-label="value" value={String(value ?? '')} readOnly />
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ on: false, p: 1234 }}
      validationMode={ValidationMode.None}
      fieldInputMap={{ '/p': Input }}
    />,
  );
  const input = view.getByRole('textbox', { name: 'value' });
  if (!(input instanceof HTMLInputElement))
    throw new Error('Expected the field input');
  act(() => input.focus());
  input.setSelectionRange(1, 3);
  for (const on of [true, false]) {
    act(() => ref.current!.findNode('/on')!.setValue(on));
    expect(view.getByRole('textbox', { name: 'value' })).toBe(input);
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd, input.value]).toEqual([1, 3, '1234']);
  }
});
