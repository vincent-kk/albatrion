import { createRef } from 'react';

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form, type FormHandle } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';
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
