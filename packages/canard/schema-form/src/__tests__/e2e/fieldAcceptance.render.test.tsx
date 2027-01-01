import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Form, type FormHandle, type JSONSchema } from '../../index';
import { createRenderValidator } from '../helpers/createRenderValidator';

afterEach(cleanup);

it('keeps null available to the enum and const validators without a type', async () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={{
        type: 'object',
        properties: { choice: { enum: [1, 2] }, fixed: { const: 1 } },
      }}
      defaultValue={{ choice: null, fixed: null }}
      validatorFactory={createRenderValidator()}
    />,
  );
  await act(async () => {
    await ref.current!.validate();
  });
  expect(ref.current!.getValue()).toEqual({ choice: null, fixed: null });
  expect(ref.current!.findNode('/choice')?.errors.map((issue) => issue.keyword)).toEqual(['enum']);
  expect(ref.current!.findNode('/fixed')?.errors.map((issue) => issue.keyword)).toEqual(['const']);
});

/** Distinguish optional absence, invalid accepted numbers and required absence. */
const schema = {
  type: 'object',
  required: ['choice'],
  properties: {
    title: { type: 'string' },
    quantity: { type: 'integer' },
    choice: { type: 'string', enum: ['yes', 'no'] },
    rows: {
      type: 'array',
      items: {
        type: 'object',
        required: ['label'],
        properties: { label: { type: 'string' } },
      },
    },
  },
} satisfies JSONSchema;

/** Every independent write starts from the same fully accepted form. */
const initial = {
  title: 'initial',
  quantity: 2,
  choice: 'yes',
  rows: [{ label: 'initial' }],
};

it.each([
  {
    name: 'a Date at an optional string',
    path: '/title',
    source: new Date(0),
    reading: undefined,
    output: { quantity: 2, choice: 'yes', rows: initial.rows },
    display: '',
    misfit: true,
    errors: [],
  },
  {
    name: 'a fraction at an integer',
    path: '/quantity',
    source: 1.5,
    reading: 1.5,
    output: { ...initial, quantity: 1.5 },
    display: '1.5',
    misfit: false,
    errors: ['type'],
  },
  {
    name: 'a non-nullable null choice',
    path: '/choice',
    source: null,
    reading: undefined,
    output: { title: 'initial', quantity: 2, rows: initial.rows },
    display: '',
    misfit: true,
    errors: ['required'],
  },
  {
    name: 'an object at a string inside an array item',
    path: '/rows/0/label',
    source: { wrong: true },
    reading: undefined,
    output: { ...initial, rows: [{}] },
    display: '',
    misfit: true,
    errors: ['required'],
  },
])('publishes and validates the accepted reading for $name', async (row) => {
  const ref = createRef<FormHandle>();
  const onChange = vi.fn();
  const view = render(
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={initial}
      onChange={onChange}
      validatorFactory={createRenderValidator()}
      onError={() => {}}
    />,
  );
  const node = ref.current!.findNode(row.path)!;
  onChange.mockClear();

  await act(async () => {
    node.setValue(row.source);
    await ref.current!.validate();
  });

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange.mock.calls[0][0]).toEqual(row.output);
  expect(ref.current!.getValue()).toEqual(row.output);
  expect(node.value).toBe(row.reading);
  expect(node.isMisfit).toBe(row.misfit);
  const input = view.container.querySelector(
    `[data-path="${row.path}"] :is(input, select)`,
  );
  expect(input).toHaveProperty('value', row.display);
  expect(input?.getAttribute('aria-invalid')).toBe(row.misfit ? 'true' : null);
  expect(node.errors.map((error) => error.keyword)).toEqual(row.errors);
});
