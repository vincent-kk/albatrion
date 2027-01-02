import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, assert, expect, it } from 'vitest';

import { Form } from '@/schema-form/components/Form';
import type { FormHandle, FormProps } from '@/schema-form/components/Form';

import { ValidationMode } from '../../../foundations/types/state';

afterEach(cleanup);

const schema: FormProps['jsonSchema'] = {
  type: 'object',
  properties: {
    p: { type: 'object', properties: { a: { type: 'string' } } },
    list: {
      type: 'array',
      items: { type: 'object', properties: { a: { type: 'string' } } },
    },
    t: {
      type: 'object',
      options: { terminal: true },
      properties: { a: { type: 'string' } },
    },
  },
};

const value = { p: { a: 'x' }, list: [{ a: 'y' }], t: { a: 'z' } };

it.each([
  { path: 'p/a', field: '/p/a' },
  { path: '/p/../p/a', field: '/p/a' },
  { path: '/list/*/a', field: '/list/0/a' },
])(
  'applies and removes Form errors at $path through the field at $field',
  ({ path, field }) => {
    const ref = createRef<FormHandle>();
    const issues = [
      { dataPath: field, message: 'absolute field' },
      { dataPath: path, message: 'addressed field' },
    ];
    const replacement = [{ dataPath: path, message: 'replacement' }];
    const form = (errors: FormProps['errors']) => (
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={value}
        errors={errors}
        validationMode={ValidationMode.None}
      >
        <span />
      </Form>
    );

    const view = render(form(issues));
    const root = ref.current?.node;
    expect(root?.find(path)).toBe(root?.find(field));
    expect(root?.find(field)?.errors).toEqual(issues);
    expect(root?.errors).toEqual(issues);

    view.rerender(form(replacement));
    expect(root?.find(field)?.errors).toEqual(replacement);
    expect(root?.errors).toEqual(replacement);

    view.rerender(form([]));
    expect(root?.find(field)?.errors).toEqual([]);
    expect(root?.errors).toEqual([]);
  },
);

it('replaces and clears Form errors below terminals and at paths with no live field', () => {
  const ref = createRef<FormHandle>();
  const terminal = { dataPath: '/t/a', message: 'below terminal' };
  const undefinedKey = { dataPath: '/p/extra', message: 'undefined key' };
  const absentItem = { dataPath: '/list/5', message: 'item not created' };
  const issues = [terminal, undefinedKey, absentItem];
  const replacement = [{ dataPath: '/list/6', message: 'replacement' }];
  const form = (errors: FormProps['errors']) => (
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={value}
      errors={errors}
      validationMode={ValidationMode.None}
    >
      <span />
    </Form>
  );

  const view = render(form(issues));
  const root = ref.current?.node;
  expect(root?.errors).toEqual(issues);
  expect(root?.find('/t')?.errors).toEqual([terminal]);
  expect(root?.find('/p')?.errors).toEqual([]);
  expect(root?.find('/p')?.unboundErrors).toEqual([undefinedKey]);
  expect(root?.find('/list')?.errors).toEqual([]);
  expect(root?.find('/list')?.unboundErrors).toEqual([]);
  expect(root?.unboundErrors).toEqual([]);

  view.rerender(form(replacement));
  expect(root?.errors).toEqual(replacement);
  expect(root?.find('/t')?.errors).toEqual([]);
  expect(root?.find('/p')?.unboundErrors).toEqual([]);

  view.rerender(form([]));
  expect(root?.errors).toEqual([]);
  expect(root?.find('/t')?.errors).toEqual([]);
  expect(root?.find('/p')?.unboundErrors).toEqual([]);
});

it.each([
  { path: '/p/a', field: '/p/a' },
  { path: '/t/a', field: '/t' },
])(
  'replaces consumer-set errors on $field after the Form delivered an error at $path',
  ({ path, field }) => {
    const ref = createRef<FormHandle>();
    const issues = [{ dataPath: path, message: 'initial Form error' }];
    const replacement = [{ dataPath: path, message: 'next Form error' }];
    const consumer = [{ dataPath: field, message: 'consumer error' }];
    const form = (errors: FormProps['errors']) => (
      <Form
        ref={ref}
        jsonSchema={schema}
        defaultValue={value}
        errors={errors}
        validationMode={ValidationMode.None}
      >
        <span />
      </Form>
    );

    const view = render(form(issues));
    const root = ref.current?.node;
    const node = root?.find(field);
    assert(node);
    expect(node.errors).toEqual(issues);

    act(() => node.setExternalErrors(consumer));
    expect(node.errors).toEqual(consumer);
    expect(root?.errors).toEqual(consumer);
    expect(root?.globalErrors).toEqual(consumer);

    view.rerender(form(replacement));
    expect(node.errors).toEqual(replacement);

    act(() => node.setExternalErrors(consumer));
    expect(node.errors).toEqual(consumer);
    view.rerender(form([]));
    expect(node.errors).toEqual([]);
  },
);

it('clears the original wildcard recipient after an item is inserted before it', () => {
  const ref = createRef<FormHandle>();
  const issues = [{ dataPath: '/list/*/a', message: 'wildcard error' }];
  const form = (errors: FormProps['errors']) => (
    <Form
      ref={ref}
      jsonSchema={schema}
      defaultValue={value}
      errors={errors}
      validationMode={ValidationMode.None}
    >
      <span />
    </Form>
  );
  const view = render(form(issues));
  const root = ref.current?.node;
  const list = root?.find('/list');
  assert(list?.type === 'array');
  const first = root?.find('/list/0/a');
  expect(first?.errors).toEqual(issues);

  act(() => {
    list.insert(0, { a: 'new' });
  });
  expect(root?.find('/list/1/a')).toBe(first);
  expect(first?.errors).toEqual(issues);
  view.rerender(form([]));

  expect(first?.errors).toEqual([]);
  expect(root?.find('/list/0/a')?.errors).toEqual([]);
  expect(root?.errors).toEqual([]);
});
