import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import {
  Form,
  FormErrorCode,
  type FormHandle,
  type JSONSchema,
} from '@/schema-form';

afterEach(cleanup);

// prettier-ignore
const copySchema = {
  type: 'object',
  properties: {
    nickname: { type: 'string' },
    price: { type: 'number' },
    quantity: { type: 'number' },
// inject: copy once, then independent
name: {
  type: 'string',
  controls: { inject: (value) => ({ '../nickname': value }) },
},

// derived: always computed
totalPrice: {
  type: 'number',
  controls: { derived: '(../price ?? 0) * (../quantity ?? 1)' },
},
  },
} satisfies JSONSchema;

it('inject copies once per source change and leaves the target editable, while derived recomputes', () => {
  const ref = createRef<FormHandle>();
  render(<Form ref={ref} jsonSchema={copySchema} />);
  const node = (path: string) => ref.current!.findNode(path)!;

  act(() => node('/name').setValue('Ada'));
  expect(node('/nickname').value).toBe('Ada');
  act(() => node('/nickname').setValue('Bob'));
  expect(node('/nickname').value).toBe('Bob');
  expect(node('/name').value).toBe('Ada');
  act(() => node('/name').setValue('Eve'));
  expect(node('/nickname').value).toBe('Eve');

  act(() => node('/price').setValue(2));
  act(() => node('/quantity').setValue(3));
  expect(node('/totalPrice').value).toBe(6);
  act(() => node('/totalPrice').setValue(99));
  expect(node('/totalPrice').value).toBe(99);
  act(() => node('/price').setValue(5));
  expect(node('/totalPrice').value).toBe(15);
});

// prettier-ignore
const branchingSchema = {
  type: 'object',
  properties: {
    longTarget: { type: 'string' },
    shortTarget: { type: 'string' },
    audit: { type: 'object', properties: { lastShort: { type: 'string' } } },
source: {
  type: 'string',
  controls: {
    inject: (value: string | undefined) => value !== undefined && value.length > 5
      ? { '../longTarget': value }
      : { '../shortTarget': value, '/audit/lastShort': value },
  },
},
  },
} satisfies JSONSchema;

it('lets one handler inject into several targets, mixing relative and absolute paths', () => {
  const ref = createRef<FormHandle>();
  render(<Form ref={ref} jsonSchema={branchingSchema} />);
  const node = (path: string) => ref.current!.findNode(path)!;
  expect(node('/longTarget').value).toBeUndefined();
  act(() => node('/source').setValue('abc'));
  expect(node('/shortTarget').value).toBe('abc');
  expect(node('/audit/lastShort').value).toBe('abc');
  expect(node('/longTarget').value).toBeUndefined();
  act(() => node('/source').setValue('abcdefg'));
  expect(node('/longTarget').value).toBe('abcdefg');
  expect(node('/shortTarget').value).toBe('abc');
});

// prettier-ignore
const listSchema = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: { type: 'object', properties: { name: { type: 'string' } } },
    },
    late: {
      type: 'string',
      controls: { inject: (value) => (value ? { '/rows/5/name': value, '/note': value } : {}) },
    },
title: {
  type: 'string',
  controls: {
    inject: (value: string | undefined) => value === undefined
      ? {}
      : { '/rows': [{ name: 'first' }, {}], '/rows/1/name': value },
  },
},
  },
} satisfies JSONSchema;

it('writes a row an earlier entry added, keeps an undeclared name and refuses a missing position', () => {
  const ref = createRef<FormHandle>();
  render(<Form ref={ref} jsonSchema={listSchema} />);
  const node = (path: string) => ref.current!.findNode(path)!;

  act(() => node('/title').setValue('second'));
  expect(node('/rows').value).toEqual([{ name: 'first' }, { name: 'second' }]);

  expect(() => act(() => node('/late').setValue('x'))).toThrow(
    expect.objectContaining({ code: FormErrorCode.InjectTargetMissing }),
  );
  expect(ref.current!.getValue()).toEqual({
    title: 'second',
    rows: [{ name: 'first' }, { name: 'second' }],
    late: 'x',
    note: 'x',
  });
});

// prettier-ignore
const conditionalSchema = {
  type: 'object',
  properties: {
preset: {
  type: 'string',
  controls: {
    inject: (value: string | undefined) => value === 'loan'
      ? { '/plan': { kind: 'loan', limit: 500, rate: 3 } }
      : {},
  },
},
plan: {
  type: 'object',
  properties: {
    kind: { type: 'string' },
    // Declared here with its own condition: takes the 500 together with `kind`.
    limit: { type: 'number', controls: { active: "../kind === 'loan'" } },
  },
  allOf: [
    {
      // Declared only by the branch that `kind` turns on: `rate` stays empty.
      controls: { active: "./kind === 'loan'" },
      properties: { rate: { type: 'number' } },
    },
  ],
},
  },
} satisfies JSONSchema;

it('fills a field with its own condition, but no field of the branch the same write turns on', () => {
  const ref = createRef<FormHandle>();
  render(<Form ref={ref} jsonSchema={conditionalSchema} />);
  act(() => ref.current!.findNode('/preset')!.setValue('loan'));
  expect(ref.current!.getValue()).toEqual({
    preset: 'loan',
    plan: { kind: 'loan', limit: 500 },
  });
  act(() =>
    ref.current!.setValue({ plan: { kind: 'loan', limit: 500, rate: 3 } }),
  );
  expect(ref.current!.getValue()).toEqual({
    plan: { kind: 'loan', limit: 500, rate: 3 },
  });
});

it('keeps loaded rows at the mount and replaces them when the source changes later', () => {
  const ref = createRef<FormHandle>();
  render(
    <Form
      ref={ref}
      jsonSchema={listSchema}
      defaultValue={{ title: 'last', rows: [{ name: 'keep' }] }}
    />,
  );
  const node = (path: string) => ref.current!.findNode(path)!;
  expect(node('/rows').value).toEqual([{ name: 'keep' }]);
  act(() => node('/title').setValue('next'));
  expect(node('/rows').value).toEqual([{ name: 'first' }, { name: 'next' }]);
});

it('runs a handler when it becomes the applied one, although the value stays', () => {
  const ref = createRef<FormHandle>();
  const fragment = (on: number, mark: string) => ({
    controls: { active: `./on === ${on}` },
    properties: { code: { controls: { inject: () => ({ '../out': mark }) } } },
  });
  render(
    <Form
      ref={ref}
      jsonSchema={
        {
          type: 'object',
          properties: {
            on: { type: 'number' },
            code: { type: 'string' },
            out: { type: 'string' },
          },
          allOf: [fragment(1, 'first'), fragment(2, 'second')],
        } as unknown as JSONSchema
      }
      defaultValue={{ on: 1, code: 'c' }}
    />,
  );
  const node = (path: string) => ref.current!.findNode(path)!;
  expect(node('/out').value).toBe('first');
  act(() => node('/out').setValue('by hand'));
  act(() => node('/code').setValue('c'));
  expect(node('/out').value).toBe('by hand');
  act(() => node('/on').setValue(2));
  expect(node('/out').value).toBe('second');
  act(() => node('/out').setValue('by hand'));
  act(() => node('/on').setValue(0));
  expect(node('/out').value).toBe('by hand');
  act(() => node('/on').setValue(2));
  expect(node('/out').value).toBe('second');
});
