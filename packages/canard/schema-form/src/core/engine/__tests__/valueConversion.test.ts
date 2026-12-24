import { describe, expect, it } from 'vitest';

import type { SchemaTypeName } from '../foundations/types/schemaType';
import { readAcceptedValue } from '../foundations/utils/parse/readAcceptedValue';
import {
  K_ARRAY,
  K_BOOLEAN,
  K_NULL,
  K_NUMBER,
  K_OBJECT,
  K_STRING,
} from '../processes/calculate/structures/contract/utils/kinds/kindBits';
import { readAs } from '../processes/calculate/structures/state/utils/values/readAs';

const KIND_BITS: Record<SchemaTypeName, number> = {
  string: K_STRING,
  number: K_NUMBER,
  integer: K_NUMBER,
  boolean: K_BOOLEAN,
  null: K_NULL,
  object: K_OBJECT,
  array: K_ARRAY,
};

/** The calculation reads by a mask and an input's draft by a list of names. Both follow one table. */
const READERS = {
  readAs: (source: unknown, kinds: readonly SchemaTypeName[]) =>
    readAs(
      kinds.reduce((mask, kind) => mask | KIND_BITS[kind], 0),
      source,
    ),
  readAcceptedValue: (source: unknown, kinds: readonly SchemaTypeName[]) =>
    readAcceptedValue(source, kinds),
};

const none = undefined;

/**
 * What a source reads as when the field accepts, in this order: string, number, boolean, string and number, string and
 * boolean, number and boolean, all three. A number text with spaces around it is left out, because how much space
 * counts is undecided.
 */
const SCALARS: readonly (readonly [unknown, ...unknown[]])[] = [
  // Text
  ['', '', none, none, '', '', none, ''],
  ['abc', 'abc', none, none, 'abc', 'abc', none, 'abc'],
  ['true', 'true', none, true, 'true', 'true', true, 'true'],
  ['false', 'false', none, false, 'false', 'false', false, 'false'],
  ['True', 'True', none, none, 'True', 'True', none, 'True'],
  ['0', '0', 0, none, '0', '0', 0, '0'],
  ['1', '1', 1, none, '1', '1', 1, '1'],
  ['-3', '-3', -3, none, '-3', '-3', -3, '-3'],
  ['4.2', '4.2', 4.2, none, '4.2', '4.2', 4.2, '4.2'],
  ['1.0', '1.0', 1, none, '1.0', '1.0', 1, '1.0'],
  ['1e2', '1e2', 100, none, '1e2', '1e2', 100, '1e2'],
  ['1E-2', '1E-2', 0.01, none, '1E-2', '1E-2', 0.01, '1E-2'],
  // Text that only begins like a number, or that JSON does not spell so
  ['12abc', '12abc', none, none, '12abc', '12abc', none, '12abc'],
  ['+1', '+1', none, none, '+1', '+1', none, '+1'],
  ['007', '007', none, none, '007', '007', none, '007'],
  ['.5', '.5', none, none, '.5', '.5', none, '.5'],
  ['5.', '5.', none, none, '5.', '5.', none, '5.'],
  ['0x10', '0x10', none, none, '0x10', '0x10', none, '0x10'],
  ['NaN', 'NaN', none, none, 'NaN', 'NaN', none, 'NaN'],
  [
    'Infinity',
    'Infinity',
    none,
    none,
    'Infinity',
    'Infinity',
    none,
    'Infinity',
  ],
  ['1e999', '1e999', none, none, '1e999', '1e999', none, '1e999'],
  // The last safe integer and the first unsafe one
  [
    '9007199254740991',
    '9007199254740991',
    9007199254740991,
    none,
    '9007199254740991',
    '9007199254740991',
    9007199254740991,
    '9007199254740991',
  ],
  [
    '9007199254740992',
    '9007199254740992',
    none,
    none,
    '9007199254740992',
    '9007199254740992',
    none,
    '9007199254740992',
  ],
  // Text that spells another JSON value
  ['null', 'null', none, none, 'null', 'null', none, 'null'],
  ['{}', '{}', none, none, '{}', '{}', none, '{}'],
  ['[]', '[]', none, none, '[]', '[]', none, '[]'],
  // Numbers
  [0, '0', 0, false, 0, '0', 0, 0],
  [1, '1', 1, true, 1, '1', 1, 1],
  [2, '2', 2, none, 2, '2', 2, 2],
  [12.5, '12.5', 12.5, none, 12.5, '12.5', 12.5, 12.5],
  [-3, '-3', -3, none, -3, '-3', -3, -3],
  [NaN, none, none, none, none, none, none, none],
  [Infinity, none, none, none, none, none, none, none],
  // Booleans
  [true, 'true', 1, true, 'true', true, true, true],
  [false, 'false', 0, false, 'false', false, false, false],
  // Values no scalar is made from
  [none, none, none, none, none, none, none, none],
  [null, none, none, none, none, none, none, none],
  [{}, none, none, none, none, none, none, none],
  [[], none, none, none, none, none, none, none],
];
const COLUMNS: readonly (readonly SchemaTypeName[])[] = [
  ['string'],
  ['number'],
  ['boolean'],
  ['string', 'number'],
  ['string', 'boolean'],
  ['number', 'boolean'],
  ['string', 'number', 'boolean'],
];

describe.each(Object.entries(READERS))('%s', (_name, read) => {
  it('reads every scalar as the table says, in any order of the kinds', () => {
    for (const [source, ...readings] of SCALARS) {
      expect(readings).toHaveLength(COLUMNS.length);
      const inOrder = COLUMNS.map((kinds) => read(source, kinds));
      const reversed = COLUMNS.map((kinds) =>
        read(source, [...kinds].reverse()),
      );
      expect([source, ...inOrder]).toStrictEqual([source, ...readings]);
      expect([source, ...reversed]).toStrictEqual([source, ...readings]);
    }
  });

  it('reads an integer like a number, fractions included', () => {
    for (const [source, , reading] of SCALARS)
      expect(read(source, ['integer'])).toStrictEqual(reading);
  });

  it('reads null, objects and arrays only as themselves', () => {
    const object = { a: 1 };
    const array = [1];
    const date = new Date(0);
    expect(read(null, ['null'])).toBeNull();
    expect(read(null, ['string', 'null'])).toBeNull();
    expect(read(object, ['object'])).toBe(object);
    expect(read(date, ['object'])).toBe(date);
    expect(read(array, ['array'])).toBe(array);
    expect(read(array, ['object'])).toBeUndefined();
    expect(read(object, ['array'])).toBeUndefined();
    for (const source of ['null', '{}', '[]', '', 0, false])
      expect(read(source, ['null', 'object', 'array'])).toBeUndefined();
  });
});
