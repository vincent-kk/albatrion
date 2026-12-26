import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  type FieldInputProps,
  Form,
  type FormHandle,
  type FormProps,
  FormWarningCode,
  ValidationMode,
  isArrayNode,
} from '../../index';

afterEach(cleanup);

/** Input that clears its node when the user deletes the text. */
const Editor = ({ defaultValue, onChange }: FieldInputProps) => (
  <input
    aria-label="Array item"
    defaultValue={String(defaultValue ?? '')}
    onChange={() => onChange(undefined)}
  />
);

/** Uncontrolled editor whose numeric emission may be followed by a handle write. */
const NumberEditor = ({ defaultValue, onChange }: FieldInputProps) => (
  <input
    aria-label="Array item"
    defaultValue={String(defaultValue ?? '')}
    onChange={({ target: { value } }) =>
      onChange(value === '' ? undefined : Number(value))
    }
  />
);

/** Whole-array input that clears the second position while retaining the first. */
const WholeArrayEditor = ({ onChange }: FieldInputProps) => (
  <input
    aria-label="Whole array"
    defaultValue="12,13"
    onChange={() => onChange([12, undefined])}
  />
);

it('keeps the whole-array editor focused when its emission clears a position', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'array', items: { type: 'number' } }}
      defaultValue={[12, 13]}
      fieldInputMap={{ '': WholeArrayEditor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('Whole array');
  input.focus();
  fireEvent.change(input, { target: { value: '12,' } });

  expect(ref.current!.node!.outputValue).toEqual([12, undefined]);
  expect(view.getByLabelText('Whole array')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it.each([
  { name: 'enum', items: { enum: [12, 13] } },
  { name: 'const', items: { const: 12 } },
] as const)('clears an untyped $name input without a misfit', ({ items }) => {
  const ref = createRef<FormHandle>();
  const onError = vi.fn<NonNullable<FormProps['onError']>>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'array', items }}
      defaultValue={[12, 13]}
      fieldInputMap={{ '/0': Editor }}
      validationMode={ValidationMode.None}
      onError={onError}
    />,
  );
  onError.mockClear();
  fireEvent.change(view.getByLabelText('Array item'), {
    target: { value: '' },
  });

  expect.soft(ref.current!.findNode('/0')!.value).toBeUndefined();
  expect(onError.mock.calls.map(([record]) => record)).not.toContainEqual(
    expect.objectContaining({ code: FormWarningCode.Misfit }),
  );
});

it.each([
  {
    name: 'multiple leaf types',
    list: { type: 'array', items: { type: ['number', 'string'] } },
  },
  {
    name: 'multiple item declarations',
    list: {
      type: 'array',
      allOf: [
        { controls: { active: '#/asText' }, items: { type: 'string' } },
        {
          controls: { active: '#/asText === false' },
          items: { type: 'number' },
        },
      ],
    },
  },
] as const)('keeps a cleared input focused with $name', ({ list }) => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: { asText: { type: 'boolean' }, list },
      }}
      defaultValue={{ asText: false, list: [12, 13] }}
      fieldInputMap={{ '/list/0': Editor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('Array item');
  input.focus();
  fireEvent.change(input, { target: { value: '' } });

  expect(ref.current!.findNode('/list/0')!.source).toBeUndefined();
  expect.soft(view.getByLabelText('Array item')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it.each([
  {
    name: 'the last integer item',
    path: '/1',
    list: { type: 'array', items: { type: 'integer' } },
    source: undefined,
  },
  {
    name: 'a tuple position',
    path: '/0',
    list: {
      type: 'array',
      prefixItems: [{ type: 'number' }, { type: 'number' }],
    },
    source: undefined,
  },
  {
    name: 'a nullable item',
    path: '/0',
    list: { type: 'array', items: { type: ['number', 'null'] } },
    source: undefined,
  },
] as const)(
  'keeps $name focused when the input clears',
  ({ path, list, source }) => {
    const ref = createRef<FormHandle>();
    const view = render(
      <Form
        ref={ref}
        jsonSchema={list}
        defaultValue={[12, 13]}
        fieldInputMap={{ [path]: Editor }}
        validationMode={ValidationMode.None}
      />,
    );
    const input = view.getByLabelText('Array item');
    input.focus();
    fireEvent.change(input, { target: { value: '' } });

    expect(ref.current!.findNode(path)!.source).toBe(source);
    expect(ref.current!.findNode(path)!.value).toBeUndefined();
    expect(ref.current!.findNode(path)!.isMisfit).toBe(false);
    expect(view.getByLabelText('Array item')).toBe(input);
    expect(document.activeElement).toBe(input);
  },
);

it('keeps the empty control focused when typing then clearing in one batch', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'array', items: { type: 'number' } }}
      defaultValue={[12, 13]}
      fieldInputMap={{ '/0': NumberEditor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('Array item');
  input.focus();
  act(() => {
    ref.current!.node!.batch(() => {
      fireEvent.change(input, { target: { value: '7' } });
      fireEvent.change(input, { target: { value: '' } });
    });
  });

  expect(ref.current!.findNode('/0')!.source).toBeUndefined();
  expect(ref.current!.findNode('/0')!.value).toBeUndefined();
  expect(view.getByLabelText('Array item')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('refreshes a text-filled input when the caller writes an empty item null', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: 'array', items: { type: 'number' } }}
      defaultValue={[12, 13]}
      fieldInputMap={{ '/0': NumberEditor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('Array item');
  input.focus();
  const list = ref.current!.node!;
  if (!isArrayNode(list)) throw new Error('Expected an array node');
  act(() => {
    list.batch(() => {
      fireEvent.change(input, { target: { value: '7' } });
      list.update(0, null);
    });
  });

  const item = ref.current!.findNode('/0')!;
  expect(item.source).toBeNull();
  expect(item.value).toBeUndefined();
  expect(view.getByLabelText('Array item')).not.toBe(input);
  expect(view.getByLabelText('Array item')).toHaveProperty('value', '');
});

it('keeps the focused input when clearing a value that failed to settle', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          a: {
            type: 'number',
            controls: { derived: '../list/0 === 7 ? ../b + 1 : 0' },
          },
          b: {
            type: 'number',
            controls: { derived: '../list/0 === 7 ? ../a + 1 : 0' },
          },
          list: { type: 'array', items: { type: 'number' } },
        },
      }}
      defaultValue={{ list: [12, 13] }}
      fieldInputMap={{ '/list/0': NumberEditor }}
      validationMode={ValidationMode.None}
      onError={vi.fn()}
    />,
  );
  const root = ref.current!.node!;
  act(() => {
    expect(() => root.find('/list/0')!.setValue(7)).toThrow(
      'Settlement budget exceeded at /list/0',
    );
  });
  expect(root.diagnostics.status).toBe('degraded');

  const input = view.getByLabelText('Array item');
  input.focus();
  fireEvent.change(input, { target: { value: '' } });

  const item = ref.current!.findNode('/list/0')!;
  expect(root.diagnostics.status).toBe('stable');
  expect(item.source).toBeUndefined();
  expect(item.value).toBeUndefined();
  expect(item.isMisfit).toBe(false);
  expect(view.getByLabelText('Array item')).toBe(input);
  expect(document.activeElement).toBe(input);
});

it('clears an object item without a placeholder or refresh', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'array',
        items: { type: 'object', properties: { label: { type: 'string' } } },
      }}
      defaultValue={[{ label: 'x' }]}
      fieldInputMap={{ '/0': Editor }}
      validationMode={ValidationMode.None}
    />,
  );
  const input = view.getByLabelText('Array item');
  input.focus();
  fireEvent.change(input, { target: { value: '' } });

  const item = ref.current!.findNode('/0')!;
  expect(item.source).toBeUndefined();
  expect(item.value).toBeUndefined();
  expect(item.isMisfit).toBe(false);
  expect(view.getByLabelText('Array item')).toBe(input);
  expect(document.activeElement).toBe(input);
});
