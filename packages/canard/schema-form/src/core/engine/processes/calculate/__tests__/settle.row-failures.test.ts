import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
import { SchemaFormError } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';

const number = { type: 'number' } as const;
const string = { type: 'string' } as const;
/** Text the rules of these forms can parse, and text they throw on. */
const READABLE = '{"x":1}';
const BROKEN = '{';

/** A row whose field `d` has one rule that parses its sibling `b`. */
const rowWith = (controls: Record<string, unknown>): AuthoredSchema => ({
  type: 'object',
  properties: { b: string, d: { ...number, controls } },
});
const rowWithFormula = rowWith({ derived: 'JSON.parse(../b).x' });
const formWith = (items: AuthoredSchema): AuthoredSchema => ({
  type: 'object',
  properties: { rows: { type: 'array', items }, other: number },
});
const open = (jsonSchema: AuthoredSchema, defaultValue: unknown) =>
  nodeFromJSONSchema({ jsonSchema, defaultValue }) as FieldNode;

/**
 * Run an input and list what it reports.
 * @param input - A public call.
 * @returns The code, the field's address and the rule's address of every failure, in delivery order.
 */
function readFailures(input: () => unknown) {
  try {
    input();
  } catch (error) {
    if (!(error instanceof SchemaFormError)) throw error;
    const errors = (error.details.errors as SchemaFormError[]) ?? [error];
    return errors.map(({ specific, details }) => [
      specific,
      details.path,
      details.schemaPath,
    ]);
  }
  return [];
}

const ROW_RULE = '#/properties/rows/items/properties/d/controls/';

describe('a rule that throws inside a list', () => {
  it.each([
    ['derived', 'JSON.parse(../b).x'],
    ['visible', 'JSON.parse(../b).x === 1'],
    ['readOnly', 'JSON.parse(../b).x === 1'],
    ['disabled', 'JSON.parse(../b).x === 1'],
  ])('is reported at its row until it returns (%s)', (key, expression) => {
    const root = open(formWith(rowWith({ [key]: expression })), {
      rows: [{ b: READABLE }, { b: READABLE }],
    });
    const failure = ['EXPRESSION_THREW', '/rows/1/d', ROW_RULE + key];
    const write = (address: string, value: unknown) =>
      readFailures(() => root.find(address)!.setValue(value));
    expect(write('/rows/1/b', BROKEN)).toEqual([failure]);
    expect(root.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
    });
    expect(write('/other', 1)).toEqual([failure]);
    expect(write('/rows/1/b', '{"x":3}')).toEqual([]);
    expect(root.diagnostics).toMatchObject({ status: 'stable' });
  });

  it('is reported when the form opens with the value', () => {
    expect(
      readFailures(() =>
        open(formWith(rowWithFormula), { rows: [{ b: BROKEN }] }),
      ),
    ).toEqual([['EXPRESSION_THREW', '/rows/0/d', ROW_RULE + 'derived']]);
  });

  it('is reported once for every row, by declaration and then by position', () => {
    const items: AuthoredSchema = {
      type: 'object',
      properties: {
        first: { ...number, controls: { derived: 'JSON.parse(/text).x' } },
        second: { ...number, controls: { readOnly: 'JSON.parse(/text).x' } },
      },
    };
    const root = open(
      {
        type: 'object',
        properties: { text: string, rows: { type: 'array', items } },
      },
      { text: READABLE, rows: [{}, {}] },
    );
    const failures = readFailures(() => root.find('/text')!.setValue(BROKEN));
    expect(failures.map(([, path]) => path)).toEqual([
      '/rows/0/first',
      '/rows/1/first',
      '/rows/0/second',
      '/rows/1/second',
    ]);
  });

  it.each([
    {
      place: 'an object of a row',
      items: { type: 'object', properties: { o: rowWithFormula } },
      row: { o: { b: READABLE } },
      field: '/rows/0/o',
      rule: '#/properties/rows/items/properties/o/properties/d/controls/derived',
    },
    {
      place: 'a row of a row',
      items: {
        type: 'object',
        properties: { inner: { type: 'array', items: rowWithFormula } },
      },
      row: { inner: [{ b: READABLE }, { b: READABLE }] },
      field: '/rows/0/inner/1',
      rule: '#/properties/rows/items/properties/inner/items/properties/d/controls/derived',
    },
  ] satisfies {
    place: string;
    items: AuthoredSchema;
    row: unknown;
    field: string;
    rule: string;
  }[])('is reported from $place', ({ items, row, field, rule }) => {
    const root = open(formWith(items), { rows: [row] });
    expect(
      readFailures(() => root.find(field + '/b')!.setValue(BROKEN)),
    ).toEqual([['EXPRESSION_THREW', field + '/d', rule]]);
  });

  it('is reported from a fixed position and from a recursive list', () => {
    const tuple = open(
      {
        type: 'object',
        properties: { rows: { type: 'array', prefixItems: [rowWithFormula] } },
      },
      { rows: [{ b: READABLE }] },
    );
    expect(
      readFailures(() => tuple.find('/rows/0/b')!.setValue(BROKEN)),
    ).toEqual([
      [
        'EXPRESSION_THREW',
        '/rows/0/d',
        '#/properties/rows/prefixItems/0/properties/d/controls/derived',
      ],
    ]);

    const entry: AuthoredSchema = {
      type: 'object',
      properties: {
        ...rowWithFormula.properties,
        rows: { type: 'array', items: { $ref: '#/$defs/entry' } },
      },
    };
    const tree = open(
      { ...formWith({ $ref: '#/$defs/entry' }), $defs: { entry } },
      { rows: [{ b: READABLE, rows: [{ b: READABLE }] }] },
    );
    expect(
      readFailures(() => tree.find('/rows/0/rows/0/b')!.setValue(BROKEN)),
    ).toEqual([
      [
        'EXPRESSION_THREW',
        '/rows/0/rows/0/d',
        '#/$defs/entry/properties/d/controls/derived',
      ],
    ]);
  });

  it('follows its row when the list is edited', () => {
    const root = open(formWith(rowWithFormula), { rows: [{ b: READABLE }] });
    const rows = root.find('/rows') as Extract<FieldNode, { type: 'array' }>;
    const paths = (input: () => unknown) =>
      readFailures(input).map(([, path]) => path);
    expect(paths(() => rows.push({ b: BROKEN }))).toEqual(['/rows/1/d']);
    expect(paths(() => rows.insert(0, { b: READABLE }))).toEqual(['/rows/2/d']);
    expect(paths(() => rows.remove(2))).toEqual([]);
    expect(root.diagnostics).toMatchObject({ status: 'stable' });
  });
});

describe('rows that end in the input in which they throw', () => {
  const schema: AuthoredSchema = {
    type: 'object',
    properties: {
      text: {
        ...string,
        controls: {
          inject: (text: unknown) => (text === BROKEN ? { '../rows': [] } : {}),
        },
      },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            d: { ...number, controls: { derived: 'JSON.parse(/text).x' } },
          },
        },
      },
    },
  };

  it('are reported, and a new row that brings its value is not', () => {
    const root = open(schema, { text: READABLE, rows: [{}, {}] });
    const paths = readFailures(() => root.find('/text')!.setValue(BROKEN)).map(
      ([, path]) => path,
    );
    expect(paths).toEqual(['/rows/0/d', '/rows/1/d']);
    const rows = root.find('/rows') as Extract<FieldNode, { type: 'array' }>;
    expect(readFailures(() => rows.push({ d: 9 }))).toEqual([]);
    expect(root.outputValue).toEqual({ text: BROKEN, rows: [{ d: 9 }] });
  });
});
