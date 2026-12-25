import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import {
  type FieldNode,
  SetValueOption,
  mountFieldNode,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';
import { FormErrorCode, type FormErrorRecord } from '@/schema-form/errors';

const number = { type: 'number' } as const;

/**
 * Build a form that is not mounted yet.
 * @param schema - The authored form.
 * @param snapshot - The data it opens with.
 * @returns The form and the codes and addresses it reported.
 */
const makeForm = (
  schema: Parameters<typeof makeFieldNodeTree>[0],
  snapshot?: unknown,
) => {
  const report = vi.fn<(record: FormErrorRecord) => void>();
  const { root } = makeFieldNodeTree(schema, {
    snapshot,
    errorReporter: { hasConsumer: () => true, report },
  });
  return {
    form: root as FieldNode,
    reported: () => report.mock.calls.map(([{ code, path }]) => [code, path]),
  };
};

it('keeps the form when a reset is stopped by data too deep to copy', () => {
  const { form } = makeForm(
    { type: 'object', properties: { a: number, b: number } },
    { a: 1, b: 0 },
  );
  mountFieldNode(form);
  let deep: object = {};
  for (let depth = 0; depth < 100_000; depth++) deep = { deep };
  expect(() => reloadFieldNodeForm(form, { a: 2, deep })).toThrow(RangeError);
  expect(form.outputValue).toEqual({ a: 1, b: 0 });
  form.setValue({ b: 1 }, SetValueOption.Merge);
  expect(form.outputValue).toEqual({ a: 1, b: 1 });
});

it('tells every input the same when the form shows more than a form may', () => {
  const { form, reported } = makeForm({
    type: 'object',
    properties: { v: number, next: { $ref: '#' } },
  });
  const inputs = [
    () => mountFieldNode(form),
    () => form.setValue({ v: 1 }),
    () => form.setValue({ v: 2 }, SetValueOption.Merge),
    () => form.setValue({ v: 3 }),
  ];
  for (const input of inputs)
    expect(input).toThrow(
      expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
    );
  expect(reported()).toEqual(
    inputs.map(() => [FormErrorCode.BudgetExceeded, '']),
  );
  expect(form.outputValue).toBeUndefined();
});

it('decides no presentation rule of a row the same input removes', () => {
  const { form, reported } = makeForm(
    {
      type: 'object',
      properties: {
        k: { type: 'string' },
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              x: {
                ...number,
                controls: { visible: '/k === "b" ? missing.name : true' },
              },
            },
          },
        },
      },
    },
    { k: 'a', list: [{ x: 1 }] },
  );
  mountFieldNode(form);
  form.setValue({ k: 'b', list: [] });
  expect(form.outputValue).toEqual({ k: 'b' });
  expect(reported()).toEqual([]);
});
