import { createRef, useState } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { afterEach, expect, it, vi } from 'vitest';

import {
  type FieldInputProps,
  type FieldRendererProps,
  Form,
  type FormHandle,
  type JSONSchema,
  ValidationMode,
  isArrayNode,
} from '../../index';

afterEach(cleanup);

/**
 * Read the text shown by the actual input element.
 * @param element - Accessible element selected by field path
 * @returns Current native input text
 */
function shownValue(element: HTMLElement): string {
  if (!(element instanceof HTMLInputElement))
    throw new Error('Expected an input');
  return element.value;
}

/** Render text the way an uncontrolled plugin presents the given default. */
const Text = ({ path, defaultValue, onChange }: FieldInputProps<string>) => (
  <input
    aria-label={path}
    defaultValue={defaultValue}
    onChange={(event) => onChange(event.target.value)}
  />
);

/** Render one whole-value editor without creating child proxies. */
const Json = ({ path, defaultValue, onChange }: FieldInputProps) => (
  <input
    aria-label={path}
    defaultValue={JSON.stringify(defaultValue)}
    onChange={(event) => onChange(JSON.parse(event.target.value))}
  />
);

/** Schema for the addressed string used by the caller and input. */
const textSchema = {
  type: 'object',
  properties: { s: { type: 'string' } },
} as const;

it('refreshes an emitter overwritten by a formula with equal published endpoints', () => {
  const schema = {
    type: 'object',
    properties: {
      m: { type: 'string' },
      t: {
        type: 'string',
        controls: {
          derived: "../m === 'A' ? 'a' : 'a'",
          inject: (value: unknown) => (value === 'A' ? { '../m': 'A' } : {}),
        },
      },
    },
  } as const;
  const view = render(
    <Form
      jsonSchema={schema}
      defaultValue={{ m: 'a' }}
      fieldInputMap={{ '/t': Text }}
    />,
  );
  fireEvent.change(view.getByLabelText('/t'), { target: { value: 'A' } });
  expect(shownValue(view.getByLabelText('/t'))).toBe('a');
});

it.each([
  {
    name: 'whole object',
    schema: {
      type: 'object',
      properties: {
        o: {
          type: 'object',
          options: { terminal: false },
          properties: { s: { type: 'string' } },
        },
      },
    },
    load: { o: { s: 'a' } },
    editor: '/o',
    constituent: '/o/s',
    emitted: '{"s":"x"}',
    final: '{"s":"y"}',
    replacement: 'y',
  },
  {
    name: 'virtual tuple',
    schema: {
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'string' } },
      options: { virtual: { pair: { fields: ['a', 'b'] } } },
    },
    load: { a: 'a', b: 'b' },
    editor: '/pair',
    constituent: '/a',
    emitted: '["x","y"]',
    final: '["z","y"]',
    replacement: 'z',
  },
] satisfies ReadonlyArray<{
  name: string;
  schema: JSONSchema;
  load: object;
  editor: string;
  constituent: string;
  emitted: string;
  final: string;
  replacement: string;
}>)('reads a $name source after the last batch member', (scenario) => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={scenario.schema}
      defaultValue={scenario.load}
      validationMode={ValidationMode.None}
      fieldInputMap={{ [scenario.editor]: Json }}
    />,
  );
  act(() =>
    ref.current!.node!.batch(() => {
      fireEvent.change(view.getByLabelText(scenario.editor), {
        target: { value: scenario.emitted },
      });
      ref
        .current!.findNode(scenario.constituent)!
        .setValue(scenario.replacement);
    }),
  );
  expect(shownValue(view.getByLabelText(scenario.editor))).toBe(scenario.final);
});

it('restores the stored source after the same input relays a later value', () => {
  const relay = vi.fn();
  const Control = ({ Input }: Pick<FieldRendererProps, 'Input'>) => {
    const [hasOverride, setHasOverride] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setHasOverride(true)}>
          Enable override
        </button>
        <Input onChange={hasOverride ? relay : undefined} />
      </>
    );
  };
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={textSchema}
      defaultValue={{ s: 'a' }}
      fieldInputMap={{ '/s': Text }}
    >
      <Form.Render path="/s">
        {({ Input }) => <Control Input={Input} />}
      </Form.Render>
    </Form>,
  );
  const input = view.getByLabelText('/s');
  act(() =>
    ref.current!.node!.batch(() => {
      fireEvent.change(input, { target: { value: 'x' } });
      flushSync(() => fireEvent.click(view.getByText('Enable override')));
      expect(view.getByLabelText('/s')).toBe(input);
      fireEvent.change(input, { target: { value: 'y' } });
    }),
  );
  expect(relay).toHaveBeenCalledWith('y', expect.any(Number));
  expect(ref.current!.findNode('/s')!.value).toBe('x');
  const shown = view.getByLabelText('/s');
  expect(shownValue(shown)).toBe('x');
  expect(shown).not.toBe(input);
});

it('keeps focus for a changed updater result and an identity updater', () => {
  const update = vi.fn((_previous: unknown, result: string) => result);
  const Updater = ({
    path,
    defaultValue,
    onChange,
  }: FieldInputProps<string>) => (
    <>
      <input
        aria-label={path}
        defaultValue={defaultValue}
        onChange={(event) => {
          const draft = event.target.value;
          onChange((previous) => update(previous, draft));
        }}
      />
      <button type="button" onClick={() => onChange((previous) => previous)}>
        Keep value
      </button>
    </>
  );
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={textSchema}
      defaultValue={{ s: 'a' }}
      fieldInputMap={{ '/s': Updater }}
    />,
  );
  const input = view.getByLabelText('/s');
  input.focus();
  fireEvent.change(input, { target: { value: 'ax' } });
  expect(update.mock.calls).toEqual([['a', 'ax']]);
  expect(ref.current!.findNode('/s')!.value).toBe('ax');
  expect(view.getByLabelText('/s')).toBe(input);
  expect(document.activeElement).toBe(input);
  fireEvent.click(view.getByText('Keep value'));
  expect(view.getByLabelText('/s')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('keeps focus if later caller writes restore the last emitted text', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={textSchema}
      defaultValue={{ s: 'a' }}
      fieldInputMap={{ '/s': Text }}
    />,
  );
  const input = view.getByLabelText('/s');
  const s = ref.current!.findNode('/s')!;
  input.focus();
  act(() =>
    ref.current!.node!.batch(() => {
      fireEvent.change(input, { target: { value: 'x' } });
      s.setValue('y');
      s.setValue('x');
    }),
  );
  expect(view.getByLabelText('/s')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('keeps the emitting item focused when another member inserts before it', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'array', items: { type: 'string' } }}
      defaultValue={['a', 'b']}
      validationMode={ValidationMode.None}
      fieldInputDefinitions={[{ test: { type: 'string' }, Component: Text }]}
    />,
  );
  const input = view.getByLabelText('/1');
  const list = ref.current!.node;
  if (!isArrayNode(list)) throw new Error('Expected an array');
  input.focus();
  act(() =>
    list.batch(() => {
      fireEvent.change(input, { target: { value: 'bx' } });
      list.insert(0, 'z');
    }),
  );
  expect(ref.current!.findNode('/2')!.value).toBe('bx');
  expect(view.getByLabelText('/2')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('keeps the input of an appended object mounted while typing', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'array',
        items: {
          type: 'object',
          properties: { name: { type: 'string', default: 'new' } },
        },
      }}
      defaultValue={[{ name: 'first' }]}
      validationMode={ValidationMode.None}
      fieldInputDefinitions={[{ test: { type: 'string' }, Component: Text }]}
    />,
  );
  const list = ref.current!.node;
  if (!isArrayNode(list)) throw new Error('Expected an array');
  act(() => list.push({}));
  const input = view.getByLabelText('/1/name');
  expect(shownValue(input)).toBe('new');
  input.focus();
  fireEvent.change(input, { target: { value: 'new text' } });
  expect(ref.current!.findNode('/1/name')!.value).toBe('new text');
  expect(view.getByLabelText('/1/name')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it.each([
  { operation: 'pop', before: '/0', after: '/0', value: 'alpha' },
  { operation: 'splice', before: '/2', after: '/1', value: 'gamma' },
] as const)(
  'preserves a surviving input and its caret after $operation',
  ({ operation, before, after, value }) => {
    const ref = createRef<FormHandle>();
    const view = render(
      <Form
        ref={ref}
        jsonSchema={{ type: 'array', items: { type: 'string' } }}
        defaultValue={['alpha', 'beta', 'gamma']}
        validationMode={ValidationMode.None}
        fieldInputDefinitions={[{ test: { type: 'string' }, Component: Text }]}
      />,
    );
    const list = ref.current!.node;
    if (!isArrayNode(list)) throw new Error('Expected an array');
    const input = view.getByLabelText(before);
    if (!(input instanceof HTMLInputElement))
      throw new Error('Expected an input');
    input.focus();
    input.setSelectionRange(2, 2);
    act(() => {
      if (operation === 'pop') list.pop();
      else list.remove(1);
    });
    expect(view.getByLabelText(after)).toBe(input);
    expect(shownValue(input)).toBe(value);
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(2);
  },
);

it('remounts the formula field when the caller writes another value over its result', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          m: { type: 'string' },
          t: { type: 'string', controls: { derived: '../m' } },
        },
      }}
      defaultValue={{ m: 'a' }}
      fieldInputMap={{ '/t': Text }}
    />,
  );
  const input = view.getByLabelText('/t');
  input.focus();
  act(() => ref.current!.setValue({ m: 'a', t: 'wrong' }));
  // The formula runs again only when what it reads changes.
  expect(shownValue(view.getByLabelText('/t'))).toBe('wrong');
  expect(view.getByLabelText('/t')).not.toBe(input);
});
