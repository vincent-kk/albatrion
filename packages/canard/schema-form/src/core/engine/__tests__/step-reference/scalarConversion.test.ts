import { expect, it } from 'vitest';

import { readInput } from './readInput';
import {
  scalarKinds,
  scalarOrders,
  scalarSources,
} from './scalarConversionCases';
import type { Value } from './types';

/** Columns in canonical kind order, frozen from the pre-change readings. */
const baselineKinds = [
  'string',
  'string,number',
  'string,number,integer',
  'string,number,integer,boolean',
  'string,number,boolean',
  'string,integer',
  'string,integer,boolean',
  'string,boolean',
  'number',
  'number,integer',
  'number,integer,boolean',
  'number,boolean',
  'integer',
  'integer,boolean',
  'boolean',
];

/** Pre-change reading for each source and canonical list. */
const baseline = [
  '"0" 0 0 0 0 0 0 undefined 0 0 0 0 0 0 false', // 0
  '"0" -0 -0 -0 -0 -0 -0 undefined -0 -0 -0 -0 -0 -0 false', // -0
  '"1" 1 1 1 1 1 1 undefined 1 1 1 1 1 1 true', // 1
  '"2" 2 2 2 2 2 2 "2" 2 2 2 2 2 2 undefined', // 2
  '"2.5" 2.5 2.5 2.5 2.5 2.5 2.5 "2.5" 2.5 2.5 2.5 2.5 2.5 2.5 undefined', // 2.5
  '"true" "true" "true" true true "true" true true undefined undefined true true undefined true true', // true
  '"false" "false" "false" false false "false" false false undefined undefined false false undefined false false', // false
  '"" "" "" "" "" "" "" "" undefined undefined undefined undefined undefined undefined undefined', // ""
  '"0" "0" "0" "0" "0" "0" "0" "0" 0 0 0 0 0 0 undefined', // "0"
  '"1" "1" "1" "1" "1" "1" "1" "1" 1 1 1 1 1 1 undefined', // "1"
  '"2" "2" "2" "2" "2" "2" "2" "2" 2 2 2 2 2 2 undefined', // "2"
  '"2.5" "2.5" "2.5" "2.5" "2.5" "2.5" "2.5" "2.5" 2.5 2.5 2.5 2.5 2.5 2.5 undefined', // "2.5"
  '"true" "true" "true" "true" "true" "true" "true" "true" undefined undefined true true undefined true true', // "true"
  '"false" "false" "false" "false" "false" "false" "false" "false" undefined undefined false false undefined false false', // "false"
  '"abc" "abc" "abc" "abc" "abc" "abc" "abc" "abc" undefined undefined undefined undefined undefined undefined undefined', // "abc"
  'undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined', // NaN
  'undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined', // null
  'undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined', // {}
  'undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined', // []
].map((row) => row.split(' '));

/**
 * Preserve signed zero and distinguish text from other scalar readings.
 * @param value - One reading from the scalar table.
 * @returns Its representation in the frozen table.
 */
function encode(value: Value): string {
  if (Object.is(value, -0)) return '-0';
  return JSON.stringify(value) ?? 'undefined';
}

it('preserves members and keeps every scalar reading stable across orders and repeats', () => {
  const orders = scalarOrders(scalarKinds);
  expect(orders).toHaveLength(64);
  for (const types of orders) {
    const canonical = scalarKinds.filter((kind) => types.includes(kind));
    for (const source of scalarSources) {
      const reading = readInput(source, types);
      expect(reading).toBe(readInput(source, canonical));
      if (reading !== undefined)
        expect(readInput(reading, types)).toBe(reading);
      if (
        (typeof source === 'number' &&
          Number.isFinite(source) &&
          (types.includes('number') || types.includes('integer'))) ||
        (typeof source === 'string' && types.includes('string')) ||
        (typeof source === 'boolean' && types.includes('boolean'))
      )
        expect(reading).toBe(source);
    }
    expect(readInput(undefined, types)).toBeUndefined();
  }
});

it('moves exactly the nine approved readings from the frozen scalar table', () => {
  const changes = [];
  for (const types of scalarOrders(scalarKinds)) {
    const key = types.join(',');
    const column = baselineKinds.indexOf(key);
    if (column === -1) continue;
    for (const [row, source] of scalarSources.entries()) {
      const actual = encode(readInput(source, types));
      const before = baseline[row][column];
      if (actual !== before)
        changes.push([encode(source), key, before, actual]);
    }
  }
  expect(changes).toEqual(
    expect.arrayContaining([
      ['0', 'string,boolean', 'undefined', '"0"'],
      ['-0', 'string,boolean', 'undefined', '"0"'],
      ['1', 'string,boolean', 'undefined', '"1"'],
      ['true', 'number', 'undefined', '1'],
      ['false', 'number', 'undefined', '0'],
      ['true', 'integer', 'undefined', '1'],
      ['false', 'integer', 'undefined', '0'],
      ['true', 'number,integer', 'undefined', '1'],
      ['false', 'number,integer', 'undefined', '0'],
    ]),
  );
  expect(changes).toHaveLength(9);
});
