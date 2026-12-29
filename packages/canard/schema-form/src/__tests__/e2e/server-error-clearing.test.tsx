import { createRef } from 'react';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import {
  type FieldInputProps,
  Form,
  type FormHandle,
  type JSONSchema,
  ValidationMode,
} from '@/schema-form';

const text = { type: 'string' } as const;
const schema = {
  type: 'object',
  $defs: { text },
  properties: {
    name: text,
    'a/b': text,
    'm~n': text,
    'p%20q': text,
    either: { type: ['string', 'number'] },
    rows: { type: 'array', items: text },
    from: { $ref: '#/$defs/text' },
    to: { $ref: '#/$defs/text' },
  },
  options: { virtual: { period: { fields: ['from', 'to'] } } },
} as JSONSchema;
const defaultValue = {
  name: 'n',
  'a/b': 'n',
  'm~n': 'n',
  'p%20q': 'n',
  either: 'n',
  rows: ['n', 'm'],
  from: 'n',
  to: 'n',
};

/** A text input named by the address of its field. */
const TextInput = ({ path, value, onChange }: FieldInputProps<string>) => (
  <input
    aria-label={path}
    value={value ?? ''}
    onChange={({ target }) => onChange(target.value)}
  />
);
const inputs = [
  {
    test: ({ type }: { type: string }) =>
      type === 'string' || type === 'union',
    Component: TextInput,
  },
];

/** Show a form with server errors and give what types into a field and what the form lists. */
const show = (errors: { dataPath: string; message: string }[]) => {
  const handle = createRef<FormHandle<JSONSchema>>();
  const form = (jsonSchema: JSONSchema, list: typeof errors) => (
    <Form
      ref={handle}
      jsonSchema={jsonSchema}
      defaultValue={defaultValue}
      errors={list}
      validationMode={ValidationMode.None}
      fieldInputDefinitions={inputs}
    />
  );
  const view = render(form(schema, errors));
  return {
    rerender: (jsonSchema: JSONSchema, list: typeof errors) =>
      act(async () => view.rerender(form(jsonSchema, list))),
    type: (path: string) =>
      act(async () => {
        const input = screen.getByLabelText<HTMLInputElement>(path);
        fireEvent.change(input, { target: { value: input.value + '!' } });
      }),
    held: (path: string) => handle.current!.findNode(path)!.errors.length,
    listed: () => handle.current!.getErrors().map(({ message }) => message),
    handle,
  };
};

afterEach(cleanup);

it.each([
  { spelled: '/name', field: '/name' },
  { spelled: '#/name', field: '/name' },
  { spelled: 'name', field: '/name' },
  { spelled: '/name/', field: '/name' },
  { spelled: '/name/deep/er', field: '/name' },
  { spelled: '/either/deep', field: '/either' },
  { spelled: '/a~1b', field: '/a~1b' },
  { spelled: '/m~0n', field: '/m~0n' },
  { spelled: '/m~n', field: '/m~0n' },
  { spelled: '/p%20q', field: '/p%20q' },
  { spelled: '/rows/0/', field: '/rows/0' },
  { spelled: '/rows/*', field: '/rows/0' },
  { spelled: '/from', field: '/from' },
])('typing clears a server error that $spelled brings to its field', async ({ spelled, field }) => {
  const form = show([{ dataPath: spelled, message: 'server' }]);
  expect(form.held(field)).toBe(1);
  expect(form.listed()).toEqual(['server']);
  await form.type(field);
  expect(form.held(field)).toBe(0);
  expect(form.listed()).toEqual([]);
});

it.each([
  { spelled: '/rows/00', field: '/rows/0' },
  { spelled: '/rows/9', field: '/rows/0' },
  { spelled: '/p q', field: '/p%20q' },
  { spelled: '/period/from', field: '/from' },
  { spelled: '/missing', field: '/name' },
])('typing keeps a server error at $spelled, which no field received', async ({ spelled, field }) => {
  const form = show([{ dataPath: spelled, message: 'server' }]);
  expect(form.held(field)).toBe(0);
  await form.type(field);
  expect(form.listed()).toEqual(['server']);
});

it('typing clears the server error after another list, another schema and a moved row', async () => {
  const form = show([{ dataPath: '/name', message: 'first' }]);
  await form.rerender(schema, [
    { dataPath: '/name', message: 'second' },
    { dataPath: '/rows/0', message: 'row' },
  ]);
  expect(form.listed()).toEqual(['second', 'row']);
  await form.type('/name');
  expect(form.listed()).toEqual(['row']);
  const rows = form.handle.current!.findNode('/rows');
  if (rows?.type !== 'array') throw new Error('rows is no array');
  await act(async () => void rows.insert(0, 'new'));
  await form.type('/rows/0');
  expect(form.listed()).toEqual(['row']);
  await form.type('/rows/1');
  expect(form.listed()).toEqual([]);
  await form.rerender({ ...schema, title: 'Next' }, [
    { dataPath: '/name', message: 'third' },
  ]);
  expect(form.listed()).toEqual(['third']);
  await form.type('/name');
  expect(form.listed()).toEqual([]);
});
