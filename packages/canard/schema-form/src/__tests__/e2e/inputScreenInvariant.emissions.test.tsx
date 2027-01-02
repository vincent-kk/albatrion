import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import {
  type FieldInputProps,
  Form,
  type FormHandle,
  SetValueOption,
  ValidationMode,
} from '../../index';

afterEach(cleanup);

/** Object field with separately stored named children. */
const objectSchema = {
  type: 'object',
  properties: {
    o: {
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
        number: { type: 'number' },
      },
    },
  },
} as const;

/** Opaque member whose identity survives the caller input copy. */
const date = new Date(0);

it.each([
  {
    name: 'a merge patch',
    load: { a: 'a', b: 'b' },
    value: { a: '1' },
    merge: true,
    expected: { a: '1', b: 'b' },
  },
  {
    name: 'an undefined member',
    load: { a: 'a', b: 'b' },
    value: { a: '1', b: undefined },
    expected: { a: '1' },
  },
  {
    name: 'an updater merge retaining an interpreted child',
    load: { a: 'a', number: '7' },
    value: { a: '1' },
    merge: true,
    update: true,
    expected: { a: '1', number: 7 },
  },
  {
    name: 'reordered keys',
    load: { a: 'a', b: 'b' },
    value: { b: '2', a: '1' },
    expected: { a: '1', b: '2' },
  },
  {
    name: 'a Date member',
    load: { a: 'a', b: 'b', date },
    value: { a: '1', b: '2', date },
    expected: { a: '1', b: '2', date },
  },
])('keeps the object input focused when it writes $name', (scenario) => {
  const ref = createRef<FormHandle>();
  const Editor = ({ path, defaultValue, onChange }: FieldInputProps) => (
    <input
      aria-label={path}
      defaultValue={JSON.stringify(defaultValue)}
      onChange={() =>
        onChange(
          scenario.update ? () => scenario.value : scenario.value,
          scenario.merge ? SetValueOption.Merge : undefined,
        )
      }
    />
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={objectSchema}
      defaultValue={{ o: scenario.load }}
      fieldInputMap={{ '/o': Editor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('/o');
  input.focus();
  fireEvent.change(input, {
    target: { value: JSON.stringify(scenario.expected) },
  });
  expect(ref.current!.findNode('/o')!.value).toEqual(scenario.expected);
  expect(view.getByLabelText('/o')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('keeps a relayed object input focused when its parent omits an undefined member', () => {
  const Editor = ({ path, defaultValue, onChange }: FieldInputProps) => (
    <input
      aria-label={path}
      defaultValue={JSON.stringify(defaultValue)}
      onChange={() => onChange({ a: '1', b: undefined })}
    />
  );
  const view = render(
    <Form
      jsonSchema={objectSchema}
      defaultValue={{ o: { a: 'a', b: 'b' } }}
      fieldInputMap={{ '/o': Editor }}
      validationMode={ValidationMode.None}
    >
      <Form.Render path="/o">
        {({ Input, node }) => (
          <Input onChange={() => node?.setValue({ a: '1' })} />
        )}
      </Form.Render>
    </Form>,
  );
  const input = view.getByLabelText('/o');
  input.focus();
  fireEvent.change(input, { target: { value: '{"a":"1"}' } });
  expect(view.getByLabelText('/o')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it.each([
  { name: 'negative zero', writes: [-0], expected: -0 },
  { name: 'NaN', writes: [Number.NaN], expected: undefined },
  { name: 'decimal text', writes: ['1.', '1.0'], expected: 1 },
  { name: 'integer text', writes: ['7'], expected: 7 },
])('keeps the number input focused for $name', ({ writes, expected }) => {
  const ref = createRef<FormHandle>();
  const Editor = ({ path, defaultValue, onChange }: FieldInputProps) => (
    <input
      aria-label={path}
      defaultValue={String(defaultValue)}
      onChange={(event) => {
        const text = event.target.value;
        onChange(writes.find((value) => String(value) === text));
      }}
    />
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'number' }}
      defaultValue={2}
      fieldInputMap={{ '': Editor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('');
  input.focus();
  for (const value of writes) {
    fireEvent.change(input, { target: { value: String(value) } });
    expect(view.getByLabelText('')).toBe(input);
    expect(document.activeElement).toBe(input);
  }
  expect(ref.current!.node!.value).toBe(expected);
});

it('keeps the input focused when its second emission matches the end of the batch', () => {
  const ref = createRef<FormHandle>();
  const Editor = ({ defaultValue, onChange }: FieldInputProps<string>) => (
    <input
      aria-label="Draft"
      defaultValue={defaultValue}
      onChange={(event) => onChange(event.target.value)}
    />
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'string' }}
      defaultValue="initial"
      fieldInputMap={{ '': Editor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('Draft');
  input.focus();
  act(() =>
    ref.current!.node!.batch(() => {
      fireEvent.change(input, { target: { value: 'first' } });
      fireEvent.change(input, { target: { value: 'second' } });
    }),
  );
  expect(ref.current!.node!.value).toBe('second');
  expect(view.getByLabelText('Draft')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('keeps a cleared leaf array input mounted and focused', () => {
  const ref = createRef<FormHandle>();
  const Editor = ({ defaultValue, onChange }: FieldInputProps<number>) => (
    <input
      aria-label="Array item"
      defaultValue={defaultValue}
      onChange={() => onChange(undefined)}
    />
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'array', items: { type: 'number' } }}
      defaultValue={[12]}
      fieldInputMap={{ '/0': Editor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('Array item');
  input.focus();
  fireEvent.change(input, { target: { value: '' } });

  expect(ref.current!.findNode('/0')!.source).toBeUndefined();
  expect(view.getByLabelText('Array item')).toBe(input);
  expect(document.activeElement).toBe(input);
});
