import { createRef } from 'react';

import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form } from '@/schema-form/components/Form';
import type { FormHandle, FormProps } from '@/schema-form/components/Form';
import { ValidationMode } from '@/schema-form/core';
import type { AuthoredSchema } from '@/schema-form/core';

afterEach(cleanup);

const schema: AuthoredSchema = {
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
  expect(root?.find('/p')?.nestedValueErrors).toEqual([undefinedKey]);
  expect(root?.find('/list')?.errors).toEqual([]);
  expect(root?.find('/list')?.nestedValueErrors).toEqual([]);
  expect(root?.nestedValueErrors).toEqual([]);

  view.rerender(form(replacement));
  expect(root?.errors).toEqual(replacement);
  expect(root?.find('/t')?.errors).toEqual([]);
  expect(root?.find('/p')?.nestedValueErrors).toEqual([]);

  view.rerender(form([]));
  expect(root?.errors).toEqual([]);
  expect(root?.find('/t')?.errors).toEqual([]);
  expect(root?.find('/p')?.nestedValueErrors).toEqual([]);
});
