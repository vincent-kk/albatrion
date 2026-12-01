import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import {
  type FieldInputProps,
  Form,
  type FormHandle,
  ValidationMode,
} from '../../index';

afterEach(cleanup);

/** A parent with one relayed child and a separate field the caller can write. */
const schema = {
  type: 'object',
  properties: {
    parent: { type: 'object', properties: { child: { type: 'string' } } },
    other: { type: 'string' },
  },
} as const;

/** Expose the text actually held by an uncontrolled input. */
const Text = ({ defaultValue, onChange }: FieldInputProps<string>) => (
  <input
    aria-label="Child"
    defaultValue={defaultValue}
    onChange={(event) => onChange(event.target.value)}
  />
);

it.each(['alone', 'before an unrelated write', 'in a batch'])(
  'keeps a swallowed child draft %s',
  (timing) => {
    const Parent = ({ ChildFields }: FieldInputProps) => (
      <>
        {ChildFields.map((Child) => (
          <Child key={Child.key} onChange={() => undefined} />
        ))}
      </>
    );
    const ref = createRef<FormHandle>();
    const view = render(
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={{ parent: { child: 'a' }, other: 'old' }}
        fieldInputMap={{ '/parent': Parent, '/parent/child': Text }}
        validationMode={ValidationMode.None}
      />,
    );
    const input = view.getByRole('textbox', { name: 'Child' });
    input.focus();
    const typeDraft = () => fireEvent.change(input, { target: { value: 'y' } });
    const writeOther = () => ref.current!.findNode('/other')!.setValue('new');
    if (timing === 'in a batch') {
      act(() =>
        ref.current!.node!.batch(() => {
          typeDraft();
          writeOther();
        }),
      );
    } else {
      typeDraft();
      if (timing === 'before an unrelated write') act(writeOther);
    }
    expect(ref.current!.findNode('/parent/child')!.value).toBe('a');
    expect(ref.current!.findNode('/other')!.value).toBe(
      timing === 'alone' ? 'old' : 'new',
    );
    const shown = view.getByRole('textbox', { name: 'Child' });
    expect(shown).toHaveProperty('value', 'y');
    expect(shown).toBe(input);
    expect(document.activeElement).toBe(input);
  },
);

it.each([
  { value: 'Y', refresh: true },
  { value: 'y', refresh: false },
])('shows $value when the parent writes it in response', ({ value, refresh }) => {
  const Parent = ({ ChildFields, onChange }: FieldInputProps) => (
    <>
      {ChildFields.map((Child) => (
        <Child key={Child.key} onChange={() => onChange({ child: value })} />
      ))}
    </>
  );
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ parent: { child: 'a' } }}
      fieldInputMap={{ '/parent': Parent, '/parent/child': Text }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByRole('textbox', { name: 'Child' });
  input.focus();
  fireEvent.change(input, { target: { value: 'y' } });
  expect(ref.current!.findNode('/parent/child')!.value).toBe(value);
  const shown = view.getByRole('textbox', { name: 'Child' });
  expect(shown).toHaveProperty('value', value);
  expect(shown !== input).toBe(refresh);
});
