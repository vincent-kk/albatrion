import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { FieldNode } from '@/schema-form/core/surface';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
const mount = (jsonSchema: object, defaultValue: object) =>
  nodeFromJSONSchema({
    jsonSchema: jsonSchema as AuthoredSchema,
    defaultValue: defaultValue as never,
    validator: createTestValidator(),
  }) as FieldNode;

describe('a formula that gives NaN requests nothing', () => {
  it.each([
    ['number', 6, 8],
    ['integer', 6, 8],
    ['string', '6', '8'],
  ])(
    'keeps the value of a %j target until the formula gives one',
    (type, kept, next) => {
      const root = mount(
        {
          type: 'object',
          properties: {
            a: NUMBER,
            twice: { type, controls: { derived: '../a * 2' } },
          },
        },
        { a: 3 },
      );
      const read = () => [
        root.find('/twice')!.value,
        (root.outputValue as any).twice,
      ];
      expect(read()).toStrictEqual([kept, kept]);
      root.find('/a')!.setValue(undefined as never);
      expect(read()).toStrictEqual([kept, kept]);
      root.find('/a')!.setValue(4 as never);
      expect(read()).toStrictEqual([next, next]);
    },
  );

  it('keeps an edited value and leaves an empty target empty', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          a: NUMBER,
          twice: { ...NUMBER, controls: { derived: '../a * 2' } },
        },
      },
      {},
    );
    expect(root.find('/twice')!.value).toBeUndefined();
    root.find('/twice')!.setValue(5 as never);
    root.find('/a')!.setValue(1 as never);
    expect(root.find('/twice')!.value).toBe(2);
    root.find('/twice')!.setValue(5 as never);
    root.find('/a')!.setValue(undefined as never);
    expect(root.find('/twice')!.value).toBe(5);
  });

  it('keeps the value of each item on its own', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                a: NUMBER,
                twice: { ...NUMBER, controls: { derived: '../a * 2' } },
              },
            },
          },
        },
      },
      { rows: [{ a: 1 }, { a: 2 }] },
    );
    root.find('/rows/0/a')!.setValue(undefined as never);
    expect(root.outputValue).toStrictEqual({
      rows: [{ twice: 2 }, { a: 2, twice: 4 }],
    });
  });

  it('passes nothing on to a formula that reads the target', () => {
    const root = mount(
      {
        type: 'object',
        properties: {
          a: NUMBER,
          twice: { ...NUMBER, controls: { derived: '../a * 2' } },
          more: { ...NUMBER, controls: { derived: '../twice + 1' } },
        },
      },
      { a: 3 },
    );
    root.find('/a')!.setValue(undefined as never);
    expect(root.outputValue).toStrictEqual({ twice: 6, more: 7 });
  });

  it('keeps the value under a formula that a condition selects', () => {
    const root = mount(
      {
        type: 'object',
        controls: { discriminator: 'kind' },
        properties: { a: NUMBER },
        oneOf: [
          {
            properties: {
              kind: { type: 'number', const: 0 },
              total: { ...NUMBER, controls: { derived: '../a * 2' } },
            },
          },
          {
            properties: {
              kind: { type: 'number', const: 1 },
              total: { ...NUMBER, controls: { derived: '../a * 3' } },
            },
          },
        ],
      },
      { kind: 0, a: 3 },
    );
    expect(root.find('/total')!.value).toBe(6);
    root.find('/a')!.setValue(undefined as never);
    expect(root.find('/total')!.value).toBe(6);
    root.find('/a')!.setValue(4 as never);
    expect(root.find('/total')!.value).toBe(8);
  });
});
