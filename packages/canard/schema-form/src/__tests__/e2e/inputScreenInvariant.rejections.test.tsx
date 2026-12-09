import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { type FieldInputProps, Form, type FormHandle } from '../../index';

afterEach(cleanup);

/** One relayed editor and one independent publication target. */
const schema = {
  type: 'object',
  properties: {
    child: { type: 'string' },
    results: { type: 'string' },
  },
} as const;

/** Report what the browser holds in the mounted input. */
const Text = ({ defaultValue, onChange }: FieldInputProps<string>) => (
  <input
    aria-label="Child"
    defaultValue={defaultValue}
    onChange={(event) => onChange(event.target.value)}
  />
);

it.each([
  { name: 'the parent writes the current value', reply: 'parent' },
  { name: 'the handle writes the current value', reply: 'handle' },
  {
    name: 'the current value is written in a publishing batch',
    reply: 'batch',
  },
  {
    name: 'results and the current value are written separately',
    reply: 'both',
  },
  { name: 'the parent does nothing', reply: 'none', holds: true },
  {
    name: 'the parent does nothing after an unrelated write',
    reply: 'prior',
    holds: true,
  },
  {
    name: 'the parent does nothing inside a batch',
    reply: 'emptyBatch',
    holds: true,
  },
  { name: 'the parent writes results only', reply: 'results', holds: true },
])(
  'shows the expected text for consecutive edits when $name',
  ({ reply, holds }) => {
    const ref = createRef<FormHandle>();
    const Parent = ({ ChildFields, onChange }: FieldInputProps) => (
      <>
        {ChildFields.filter((Child) => Child.field === 'child').map((Child) => (
          <Child
            key={Child.key}
            onChange={(value) => {
              if (reply === 'parent' || reply === 'batch')
                onChange({ child: 'a' });
              if (reply === 'both' || reply === 'results')
                ref.current!.findNode('/results')!.setValue(value);
              if (reply === 'handle' || reply === 'both')
                ref.current!.findNode('/child')!.setValue('a');
            }}
          />
        ))}
      </>
    );
    const view = render(
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={{ child: 'a', results: 'old' }}
        fieldInputMap={{ '': Parent, '/child': Text }}
      />,
    );
    const child = () => view.getByRole('textbox', { name: 'Child' });
    if (reply === 'prior')
      act(() => ref.current!.findNode('/results')!.setValue('prior'));
    for (const value of ['y', 'z']) {
      const input = child();
      input.focus();
      const type = () => fireEvent.change(input, { target: { value } });
      if (reply === 'batch' || reply === 'emptyBatch') {
        act(() =>
          ref.current!.node!.batch(() => {
            type();
            if (reply === 'batch')
              ref.current!.findNode('/results')!.setValue(value);
          }),
        );
      } else type();
      expect(ref.current!.findNode('/child')!.value).toBe('a');
      expect(child()).toHaveProperty('value', holds ? value : 'a');
      expect(child() === input).toBe(holds === true);
      expect(document.activeElement === input).toBe(holds === true);
    }
  },
);

it('restores a number clamped to the current value', () => {
  const ref = createRef<FormHandle>();
  const Number = ({ defaultValue, onChange }: FieldInputProps<number>) => (
    <input
      aria-label="Number"
      type="number"
      defaultValue={defaultValue}
      onChange={(event) => onChange(event.target.valueAsNumber)}
    />
  );
  const Parent = ({ ChildFields, onChange }: FieldInputProps) => (
    <>
      {ChildFields.map((Child) => (
        <Child key={Child.key} onChange={() => onChange({ child: 7 })} />
      ))}
    </>
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'object', properties: { child: { type: 'number' } } }}
      defaultValue={{ child: 7 }}
      fieldInputMap={{ '': Parent, '/child': Number }}
    />,
  );
  const input = view.getByRole('spinbutton');
  input.focus();
  fireEvent.change(input, { target: { value: '78' } });
  expect(ref.current!.findNode('/child')!.value).toBe(7);
  const shown = view.getByRole('spinbutton');
  expect(shown).toHaveProperty('value', '7');
  expect(shown).not.toBe(input);
  expect(document.activeElement).not.toBe(input);
});

it('keeps the same draft in both the relay and the matching asynchronous write', async () => {
  const ref = createRef<FormHandle>();
  let write: Promise<void> | undefined;
  const Parent = ({ ChildFields }: FieldInputProps) => (
    <>
      {ChildFields.filter((Child) => Child.field === 'child').map((Child) => (
        <Child
          key={Child.key}
          onChange={(value) => {
            write = Promise.resolve().then(() =>
              ref.current!.findNode('/child')!.setValue(value),
            );
          }}
        />
      ))}
    </>
  );
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ child: 'a' }}
      fieldInputMap={{ '': Parent, '/child': Text }}
    />,
  );
  const child = () => view.getByRole('textbox', { name: 'Child' });
  const input = child();
  input.focus();
  fireEvent.change(input, { target: { value: 'y' } });
  const valueAtClose = (child() as HTMLInputElement).value;
  const elementAtClose = child();
  const focusAtClose = document.activeElement;
  await act(async () => write);
  expect(valueAtClose).toBe('y');
  expect(elementAtClose).toBe(input);
  expect(focusAtClose).toBe(input);
  expect(child()).toHaveProperty('value', 'y');
  expect(child()).toBe(input);
  expect(document.activeElement).toBe(input);
});
