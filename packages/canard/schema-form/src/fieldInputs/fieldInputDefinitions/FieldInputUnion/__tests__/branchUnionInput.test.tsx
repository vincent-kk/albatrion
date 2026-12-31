import { createRef } from 'react';

import { isArray } from '@winglet/common-utils/filter';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { FieldNodeEventType, ValidationMode } from '@/schema-form/core';
import type { FieldInputProps } from '@/schema-form/types';

/** The nested union has a sibling whose input must survive host kind switches. */
const schema = {
  type: 'object',
  properties: {
    sibling: { type: 'string' },
    field: {
      type: ['object', 'string'],
      properties: { a: { type: 'string' } },
    },
  },
} as const;

afterEach(cleanup);

it('edits live child inputs and swaps the union fallback without remounting a sibling', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ field: { a: 'loaded' }, sibling: 'same' }}
      validationMode={ValidationMode.None}
    />,
  );
  const inputAt = (path: string) =>
    Array.from(view.container.querySelectorAll('input')).find(
      (input) =>
        input.closest('[data-path]')?.getAttribute('data-path') === path,
    ) ?? null;
  const sibling = inputAt('/sibling');
  expect(sibling?.value).toBe('same');
  expect(inputAt('/field')).toBeNull();
  const child = inputAt('/field/a');
  expect(child?.value).toBe('loaded');
  fireEvent.change(child!, { target: { value: 'edited' } });
  expect(ref.current!.findNode('/field/a')?.value).toBe('edited');

  act(() => ref.current!.findNode('/field')!.setValue('scalar'));
  expect(inputAt('/field/a')).toBeNull();
  expect(inputAt('/field')?.value).toBe('scalar');
  expect(inputAt('/sibling')).toBe(sibling);

  act(() => ref.current!.findNode('/field')!.setValue({ a: 'new' }));
  expect(inputAt('/field')).toBeNull();
  expect(inputAt('/field/a')?.value).toBe('new');
  expect(inputAt('/sibling')).toBe(sibling);
});

it('supplies live child components to a consumer union input', () => {
  /** Custom input renders the child binding supplied for the selected kind. */
  const CustomUnion = ({ ChildFields }: FieldInputProps) => (
    <div data-testid="custom-union">
      {ChildFields.map((Child) => (
        <Child key={Child.key} />
      ))}
    </div>
  );
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ field: { a: 'loaded' } }}
      fieldInputDefinitions={[
        { test: { type: 'union' }, Component: CustomUnion },
      ]}
      validationMode={ValidationMode.None}
    />,
  );
  const custom = view.getByTestId('custom-union');
  expect(custom.querySelector('[data-path="/field/a"] input')).not.toBeNull();
  act(() => ref.current!.findNode('/field')!.setValue('scalar'));
  expect(view.getByTestId('custom-union').querySelector('input')).toBeNull();
});

it('draws the admitted array positions of a union', () => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{ type: ['array', 'string'], items: { type: 'string' } }}
      defaultValue={['first', 'second']}
      validationMode={ValidationMode.None}
    />,
  );
  const [first, second] = view.getAllByRole('textbox');
  expect(first).toHaveProperty('value', 'first');
  expect(second).toHaveProperty('value', 'second');
  act(() => ref.current!.setValue('scalar'));
  expect(view.getByRole('textbox')).toHaveProperty('value', 'scalar');
});

it.each([
  {
    kind: 'string',
    field: schema.properties.field,
    alternate: 'from input',
    itemValue: undefined,
  },
  {
    kind: 'array',
    field: {
      ...schema.properties.field,
      type: ['object', 'array', 'string'],
      items: { type: 'string' },
    },
    alternate: ['from input'],
    itemValue: 'from input',
  },
] as const)(
  'switches object to $kind and back through a mounted custom input',
  ({ field, alternate, itemValue }) => {
    /** Relay the next value and render the child bindings of its selected kind. */
    const SwitchInput = ({ ChildFields, onChange }: FieldInputProps) => (
      <div>
        <input aria-label="Union control" readOnly value="control" />
        <button type="button" onClick={() => onChange(alternate)}>
          Switch kind
        </button>
        <button type="button" onClick={() => onChange({ a: 'returned' })}>
          Return to object
        </button>
        {ChildFields.map((Child) => (
          <Child key={Child.key} />
        ))}
      </div>
    );
    const ref = createRef<FormHandle>();
    const view = render(
      <Form
        ref={ref}
        jsonSchema={{ ...schema, properties: { ...schema.properties, field } }}
        defaultValue={{ field: { a: 'loaded' }, sibling: 'same' }}
        fieldInputDefinitions={[
          { test: { type: 'union' }, Component: SwitchInput },
        ]}
        validationMode={ValidationMode.None}
      />,
    );
    const inputAt = (path: string) =>
      view.container.querySelector(`[data-path="${path}"] input`);
    const control = view.getByRole('textbox', { name: 'Union control' });
    const sibling = inputAt('/sibling');
    expect(sibling).toHaveProperty('value', 'same');
    expect(inputAt('/field/a')).toHaveProperty('value', 'loaded');

    fireEvent.click(view.getByRole('button', { name: 'Switch kind' }));
    expect(ref.current!.findNode('/field')?.value).toEqual(alternate);
    expect(inputAt('/field/a')).toBeNull();
    if (itemValue === undefined) expect(inputAt('/field/0')).toBeNull();
    else expect(inputAt('/field/0')).toHaveProperty('value', itemValue);
    expect(view.getByRole('textbox', { name: 'Union control' })).toBe(control);
    expect(inputAt('/sibling')).toBe(sibling);

    fireEvent.click(view.getByRole('button', { name: 'Return to object' }));
    expect(ref.current!.findNode('/field')?.value).toEqual({ a: 'returned' });
    expect(inputAt('/field/a')).toHaveProperty('value', 'returned');
    expect(inputAt('/field/0')).toBeNull();
    expect(view.getByRole('textbox', { name: 'Union control' })).toBe(control);
    expect(inputAt('/sibling')).toBe(sibling);
  },
);

it('keeps the union input mounted while publishing the array it relayed', () => {
  /** Relay a freshly allocated array from an already active array branch. */
  const ArrayInput = ({ onChange }: FieldInputProps) => (
    <button type="button" onClick={() => onChange(['first', 'added'])}>
      Relay array
    </button>
  );
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: {
          field: { type: ['array', 'string'], items: { type: 'string' } },
        },
      }}
      defaultValue={{ field: ['first'] }}
      fieldInputDefinitions={[
        { test: { type: 'union' }, Component: ArrayInput },
      ]}
      validationMode={ValidationMode.None}
    >
      <Form.Render path="/field">
        {({ Input, node }) => (
          <Input
            onChange={(next: unknown) => {
              if (isArray(next)) node?.setValue([...next]);
            }}
          />
        )}
      </Form.Render>
    </Form>,
  );
  const node = ref.current!.findNode('/field')!;
  const revision = node.revision(FieldNodeEventType.RequestRefresh);
  const relay = view.getByRole('button', { name: 'Relay array' });

  fireEvent.click(relay);
  expect(node.value).toEqual(['first', 'added']);
  expect(node.revision(FieldNodeEventType.RequestRefresh)).toBe(revision);
  expect(view.getByRole('button', { name: 'Relay array' })).toBe(relay);

  act(() => node.setValue(['external']));
  expect(node.value).toEqual(['external']);
  expect(node.revision(FieldNodeEventType.RequestRefresh)).toBeGreaterThan(
    revision,
  );
  expect(view.getByRole('button', { name: 'Relay array' })).not.toBe(relay);
});

/** A text box of its own beside the children, which writes what is typed. */
const TextBesideChildren = ({ value, onChange, ChildFields }: FieldInputProps) => (
  <div>
    <input
      aria-label="Text of the union"
      defaultValue={typeof value === 'string' ? value : ''}
      onChange={(event) => onChange(event.target.value)}
    />
    {ChildFields.map((Child) => (
      <Child key={Child.key} />
    ))}
  </div>
);

it.each([
  ['has no value', undefined, false],
  ['holds an object', { a: 'loaded' }, false],
  ['holds an object whose child was edited', { a: 'loaded' }, true],
])('keeps the text box in which a text is started while the field %s', (_, value, isChildEdited) => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ field: value }}
      fieldInputDefinitions={[
        { test: { type: 'union' }, Component: TextBesideChildren },
      ]}
      validationMode={ValidationMode.None}
    />,
  );
  const readBox = () =>
    view.getByRole('textbox', { name: 'Text of the union' }) as HTMLInputElement;
  const field = ref.current!.findNode('/field')!;
  if (isChildEdited) {
    act(() => ref.current!.findNode('/field/a')!.setValue('from outside'));
    fireEvent.change(
      view.container.querySelector('[data-path="/field/a"] input')!,
      { target: { value: 'typed' } },
    );
  }
  const box = readBox();
  box.focus();
  for (const text of ['h', 'he']) {
    fireEvent.change(box, { target: { value: text } });
    expect(field.value).toBe(text);
    expect(readBox()).toBe(box);
  }
  expect(document.activeElement).toBe(box);

  act(() => field.setValue('from outside'));
  expect(readBox().value).toBe('from outside');
  act(() => field.setValue({ a: 'returned' }));
  expect(readBox().value).toBe('');
});

/** Open the form with the text box beside the children and read the box anew each time. */
const openBeside = (value: unknown, Component = TextBesideChildren) => {
  const ref = createRef<FormHandle>();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={{ field: value }}
      fieldInputDefinitions={[{ test: { type: 'union' }, Component }]}
      validationMode={ValidationMode.None}
    />,
  );
  const readBox = () =>
    view.getByRole('textbox', { name: 'Text of the union' }) as HTMLInputElement;
  return { field: ref.current!.findNode('/field')!, readBox };
};

it('shows what is written from outside in the text box, whichever kind it has', () => {
  const { field, readBox } = openBeside('initial');
  for (const value of [{ a: 'x' }, 'external', { a: 'y' }, 'another']) {
    const before = readBox();
    act(() => field.setValue(value));
    expect([readBox() === before, readBox().value]).toEqual([
      false,
      typeof value === 'string' ? value : '',
    ]);
  }
});

it('drops what was typed for an object once a text is written from outside', () => {
  const ObjectBox = ({ value, onChange, ChildFields }: FieldInputProps) => (
    <TextBesideChildren
      {...({ value, ChildFields, onChange: (a: string) => onChange({ a }) } as FieldInputProps)}
    />
  );
  const { field, readBox } = openBeside({ a: 'x' }, ObjectBox);
  const box = readBox();
  fireEvent.change(box, { target: { value: 'typed' } });
  expect(field.value).toEqual({ a: 'typed' });
  expect(readBox()).toBe(box);
  act(() => field.setValue('external'));
  expect(readBox().value).toBe('external');
});

it('holds an object that is written while a text is composed until the composition ends', () => {
  const { field, readBox } = openBeside('initial');
  const box = readBox();
  box.focus();
  fireEvent.compositionStart(box);
  fireEvent.change(box, { target: { value: '한' } });
  act(() => field.setValue({ a: 'external' }));
  expect([readBox() === box, box.value]).toEqual([true, '한']);
  fireEvent.compositionEnd(box, { data: '한' });
  expect([readBox() === box, readBox().value]).toEqual([false, '']);
  expect(field.value).toEqual({ a: 'external' });
});

it('keeps the composition that turns an object into a text', () => {
  const { field, readBox } = openBeside({ a: 'x' });
  const box = readBox();
  box.focus();
  fireEvent.compositionStart(box);
  for (const text of ['ㅎ', '한']) fireEvent.change(box, { target: { value: text } });
  fireEvent.compositionEnd(box, { data: '한' });
  expect([field.value, readBox() === box, box.value]).toEqual(['한', true, '한']);
  expect(document.activeElement).toBe(box);
});
