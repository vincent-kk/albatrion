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

it.each([
  { name: 'results only', target: 'results', stored: 'a', shown: 'y' },
  {
    name: 'results only in a batch',
    target: 'results',
    batch: true,
    stored: 'a',
    shown: 'y',
  },
  { name: 'the parent object', target: 'parent', stored: 'Y', shown: 'Y' },
  {
    name: 'results and the matching query',
    target: 'query',
    stored: 'y',
    shown: 'y',
  },
])(
  'compares the search draft by address when the parent writes $name',
  (scenario) => {
    const ref = createRef<FormHandle>();
    const Parent = ({ ChildFields, onChange }: FieldInputProps) => (
      <>
        {ChildFields.map((Child) =>
          Child.field === 'query' ? (
            <Child
              key={Child.key}
              onChange={(draft) => {
                if (scenario.target === 'parent') {
                  onChange({ query: 'Y', results: draft });
                  return;
                }
                ref.current!.findNode('/results')!.setValue(draft);
                if (scenario.target === 'query')
                  ref.current!.findNode('/query')!.setValue(draft);
              }}
            />
          ) : null,
        )}
      </>
    );
    const view = render(
      <Form
        ref={ref}
        jsonSchema={{
          type: 'object',
          properties: {
            query: { type: 'string' },
            results: { type: 'string' },
          },
        }}
        defaultValue={{ query: 'a', results: 'old' }}
        fieldInputMap={{ '': Parent, '/query': Text }}
        validationMode={ValidationMode.None}
      />,
    );
    const input = view.getByRole('textbox', { name: 'Child' });
    input.focus();
    const typeDraft = () => fireEvent.change(input, { target: { value: 'y' } });
    if (scenario.batch) act(() => ref.current!.node!.batch(typeDraft));
    else typeDraft();
    expect(ref.current!.findNode('/query')!.value).toBe(scenario.stored);
    expect(ref.current!.findNode('/results')!.value).toBe('y');
    const shown = view.getByRole('textbox', { name: 'Child' });
    expect(shown).toHaveProperty('value', scenario.shown);
    if (scenario.target === 'parent') expect(shown).not.toBe(input);
    else {
      expect(shown).toBe(input);
      expect(document.activeElement).toBe(input);
    }
  },
);

it('keeps a relaying object input mounted when a descendant write matches its draft', () => {
  const ref = createRef<FormHandle>();
  const Editor = ({ defaultValue, onChange }: FieldInputProps) => (
    <input
      aria-label="Object query"
      defaultValue={JSON.stringify(defaultValue)}
      onChange={() => onChange({ child: 'y' })}
    />
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ parent: { child: 'a' } }}
      fieldInputMap={{ '/parent': Editor }}
      validationMode={ValidationMode.None}
    >
      <Form.Render path="/parent">
        {({ Input }) => (
          <Input
            onChange={() =>
              ref.current!.findNode('/parent/child')!.setValue('y')
            }
          />
        )}
      </Form.Render>
    </Form>,
  );
  const input = view.getByRole('textbox', { name: 'Object query' });
  input.focus();
  fireEvent.change(input, { target: { value: '{"child":"y"}' } });
  expect(ref.current!.findNode('/parent')!.value).toEqual({ child: 'y' });
  const shown = view.getByRole('textbox', { name: 'Object query' });
  expect(shown).toHaveProperty('value', '{"child":"y"}');
  expect(shown).toBe(input);
  expect(document.activeElement).toBe(input);
});
