import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
import { SchemaFormError } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';

type ArrayField = Extract<FieldNode, { type: 'array' }>;

const number = { type: 'number' } as const;
const string = { type: 'string' } as const;
const open = (jsonSchema: AuthoredSchema, defaultValue?: unknown) =>
  nodeFromJSONSchema({ jsonSchema, defaultValue }) as FieldNode;

/**
 * Run a call that fails.
 * @param call - A public call.
 * @returns Its error.
 * @throws Error when the call returns.
 */
function catchError(call: () => unknown): SchemaFormError {
  try {
    call();
  } catch (error) {
    if (error instanceof SchemaFormError) return error;
    throw error;
  }
  throw new Error('The call did not fail');
}

describe('two fields of one declaration', () => {
  const entry: AuthoredSchema = {
    type: 'object',
    properties: {
      value: number,
      read: { ...number, controls: { derived: '../value + 1' } },
    },
  };

  it('read their own place', () => {
    const root = open(
      {
        type: 'object',
        $defs: { entry },
        properties: {
          first: { $ref: '#/$defs/entry' },
          second: { $ref: '#/$defs/entry' },
        },
      },
      { first: { value: 1 }, second: { value: 8 } },
    );
    expect(root.outputValue).toEqual({
      first: { value: 1, read: 2 },
      second: { value: 8, read: 9 },
    });
  });

  it('write one target in the order they are declared, not in the order of the data', () => {
    const root = open(
      {
        type: 'object',
        $defs: {
          entry: {
            type: 'object',
            properties: {
              value: {
                ...number,
                controls: { inject: (value: unknown) => ({ '/out': value }) },
              },
            },
          },
        },
        properties: {
          b: { $ref: '#/$defs/entry' },
          a: { $ref: '#/$defs/entry' },
          out: number,
        },
      },
      { a: { value: 1 }, b: { value: 2 } },
    );
    expect(root.outputValue).toMatchObject({ out: 1 });
    root.setValue({ a: { value: 11 }, b: { value: 12 } });
    expect(root.outputValue).toEqual({
      b: { value: 12 },
      a: { value: 11 },
      out: 11,
    });
  });
});

describe('a formula', () => {
  it('that throws is reported at its declaration and leaves its field as it was', () => {
    const root = open(
      {
        type: 'object',
        properties: {
          text: string,
          read: { ...number, controls: { derived: 'JSON.parse(../text)' } },
        },
      },
      { text: '1' },
    );
    root.find('/text')!.setValue('2');
    const error = catchError(() => root.find('/text')!.setValue('{'));
    expect(error).toMatchObject({
      specific: 'EXPRESSION_THREW',
      details: {
        path: '/read',
        schemaPath: '#/properties/read/controls/derived',
      },
    });
    expect(root.outputValue).toEqual({ text: '{', read: 2 });
  });

  it('that throws does not hide the failure of another one', () => {
    const throwing = {
      ...number,
      controls: { derived: 'JSON.parse(../text)' },
    };
    const root = open(
      {
        type: 'object',
        properties: { text: string, left: throwing, right: throwing },
      },
      { text: '1' },
    );
    const { details } = catchError(() => root.find('/text')!.setValue('{'));
    const paths = (details.errors as SchemaFormError[]).map(
      (error) => error.details.path,
    );
    expect(paths).toHaveLength(2);
    expect(paths).toEqual(expect.arrayContaining(['/left', '/right']));
  });

  it('keeps a result its field cannot read as the source and shows no value', () => {
    const root = open(
      {
        type: 'object',
        properties: { n: { ...number, controls: { derived: '"x"' } } },
      },
      { n: 'rejected' },
    );
    const field = root.find('/n')!;
    expect(field.source).toBe('x');
    expect(field.value).toBeUndefined();
    expect(field.isMisfit).toBe(true);
    expect(root.outputValue).toEqual({});
  });

  it('leaves its field empty after its object was emptied, until a fact changes', () => {
    const root = open(
      {
        type: 'object',
        properties: {
          seed: number,
          box: {
            type: 'object',
            properties: {
              copy: { ...number, controls: { derived: '/seed' } },
            },
          },
        },
      },
      { seed: 5, box: { copy: 7 } },
    );
    expect(root.outputValue).toEqual({ seed: 5, box: { copy: 7 } });
    root.find('/box')!.setValue({});
    expect(root.outputValue).toEqual({ seed: 5 });
    root.find('/seed')!.setValue(6);
    expect(root.outputValue).toEqual({ seed: 6, box: { copy: 6 } });
  });

  it('fills a field that the `if` of its object counts', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          seed: number,
          box: {
            type: 'object',
            properties: {
              kept: string,
              copy: { ...number, controls: { derived: '/seed' } },
            },
            if: { minProperties: 2 },
            then: { title: 'Two' },
            else: { title: 'Fewer' },
          },
        },
      },
      defaultValue: { seed: 4, box: { kept: 'k' } },
      validator: {
        compile: () => () => null,
        compileGuard: () => (value: unknown) =>
          Object.keys(value as object).length >= 2,
      },
    }) as FieldNode;
    expect(root.find('/box')!.jsonSchema).toMatchObject({ title: 'Two' });
  });
});

describe('rows whose type changes', () => {
  const rowsOf = (condition: string, type: string): AuthoredSchema => ({
    controls: { active: condition },
    items: { type } as AuthoredSchema,
  });

  it.each([
    [
      'text first',
      ['../numeric !== 1', 'string'],
      ['../numeric === 1', 'number'],
    ],
    [
      'number first',
      ['../numeric === 1', 'number'],
      ['../numeric !== 1', 'string'],
    ],
  ])(
    'keep a source they cannot read through a hidden list (%s)',
    (_order, first, second) => {
      const root = open(
        {
          type: 'object',
          properties: {
            shown: number,
            numeric: number,
            list: {
              type: 'array',
              controls: { active: '../shown === 1' },
              allOf: [rowsOf(first[0], first[1]), rowsOf(second[0], second[1])],
            },
          },
        },
        { shown: 1, numeric: 0, list: ['A'] },
      );
      root.find('/numeric')!.setValue(1);
      expect(root.find('/list')!.outputValue).toEqual([undefined]);
      root.find('/shown')!.setValue(0);
      expect(root.inactiveValues).toEqual([{ path: '/list', value: ['A'] }]);
      root.find('/shown')!.setValue(1);
      expect(root.find('/list')!.outputValue).toEqual([undefined]);
      root.find('/numeric')!.setValue(0);
      expect(root.find('/list')!.outputValue).toEqual(['A']);
    },
  );

  it('take their sources along while their declarations conflict', () => {
    const listOf = (name: string, type: string): AuthoredSchema => ({
      controls: { active: `./${name} === 1` },
      properties: {
        list: { type: 'array', items: { type } as AuthoredSchema },
      },
    });
    const root = open(
      {
        type: 'object',
        properties: { a: number, b: number, c: number },
        allOf: [
          listOf('a', 'string'),
          listOf('b', 'number'),
          listOf('c', 'boolean'),
        ],
      },
      { a: 1, b: 0, c: 0, list: ['text'] },
    );
    const list = () => root.find('/list') as ArrayField;
    const readings: unknown[] = [];
    /** Apply an input, whose conflict report is not the subject here, and read the list. */
    const apply = (input: () => unknown) => {
      try {
        input();
      } catch (error) {
        if (!(error instanceof SchemaFormError)) throw error;
      }
      readings.push([list().outputValue, list().source]);
    };
    apply(() => root.setValue({ a: 0, b: 1, c: 1, list: ['text'] }));
    apply(() => list().insert(0, 'x'));
    apply(() => list().remove(1));
    apply(() => list().insert(1, 4));
    apply(() => root.find('/c')!.setValue(0));
    apply(() => list().remove(0));
    expect(readings).toEqual([
      [[undefined], ['text']],
      [
        [undefined, undefined],
        ['x', 'text'],
      ],
      [[undefined], ['x']],
      [
        [undefined, undefined],
        ['x', 4],
      ],
      [
        [undefined, 4],
        ['x', 4],
      ],
      [[4], [4]],
    ]);
  });
});

it('null is the value of a field whose declarations share only null', () => {
  const sharedOf = (type: string): AuthoredSchema => ({
    controls: { active: 'true' },
    properties: { shared: { type: [type, 'null'] } as AuthoredSchema },
  });
  const root = open(
    { type: 'object', allOf: [sharedOf('string'), sharedOf('number')] },
    { shared: null },
  );
  expect(root.find('/shared')!.value).toBeNull();
  expect(root.outputValue).toEqual({ shared: null });
  expect(root.diagnostics).toMatchObject({ status: 'stable' });
});

it('an infinite number is no value of a number field', () => {
  expect(open(number, 4).value).toBe(4);
  const field = open(number, Infinity);
  expect(field.value).toBeUndefined();
  expect(field.isMisfit).toBe(true);
});

it.each([
  ['pop', []],
  ['remove', [0]],
  ['clear', []],
] as const)(
  '%s on an object names the field and the method',
  (method, args) => {
    const root = open(
      {
        type: 'object',
        properties: { list: { type: 'object', properties: { value: string } } },
      },
      { list: { value: 'one' } },
    );
    const list = root.find('/list') as unknown as Record<
      string,
      (...args: readonly number[]) => unknown
    >;
    expect(catchError(() => list[method](...args))).toMatchObject({
      specific: 'ARRAY_METHOD_ON_NON_ARRAY',
      details: { path: '/list', method },
    });
    expect(root.outputValue).toEqual({ list: { value: 'one' } });
  },
);

it('a write beside keys with special names keeps the earlier output and the other children', () => {
  const root = open(
    {
      type: 'object',
      properties: {
        constructor: string,
        group: { type: 'object', properties: { x: number } },
      } as AuthoredSchema['properties'],
    },
    JSON.parse('{"constructor":"ctor","__proto__":{"p":1},"group":{"x":1}}'),
  );
  const readKey = (output: unknown, key: string) =>
    Object.getOwnPropertyDescriptor(output, key)?.value;
  const before = root.outputValue;
  root.find('/constructor')!.setValue('changed');
  const after = root.outputValue;
  expect(readKey(before, 'constructor')).toBe('ctor');
  expect(readKey(after, 'constructor')).toBe('changed');
  expect(readKey(after, '__proto__')).toEqual({ p: 1 });
  for (const key of ['__proto__', 'group'])
    expect(readKey(after, key)).toBe(readKey(before, key));
  expect(root.outputValue).toBe(after);
  root.find('/constructor')!.setValue('again');
  expect(readKey(after, 'constructor')).toBe('changed');
});
