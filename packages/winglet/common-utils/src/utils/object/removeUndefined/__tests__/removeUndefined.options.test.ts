import { expect, it } from 'vitest';

import { removeUndefined } from '../removeUndefined';

it('preserves holes, explicit undefined, and nested array positions', () => {
  const values = Array<unknown>(4);
  values[1] = undefined;
  values[3] = [{ keep: 1, drop: undefined }];
  const result = removeUndefined(values, { arrays: 'preserve' });
  expect(result).not.toBe(values);
  expect(result).toHaveLength(4);
  expect(Object.keys(result)).toEqual(['1', '3']);
  expect(result[3]).toEqual([{ keep: 1 }]);
  expect(Object.keys(result[3] as object[])).toEqual(['0']);
  expect(Object.keys((result[3] as object[])[0])).toEqual(['keep']);
});

it('retains nested arrays without reading their elements', () => {
  const items = [undefined];
  Object.defineProperty(items, 0, { get() { throw new Error('array read'); } });
  const input = { items, drop: undefined };
  const result = removeUndefined(input, { arrays: 'retain' });
  expect(result.items).toBe(items);
  expect(Object.keys(result)).toEqual(['items']);
});

it('normalizes null prototypes and writes reserved own data', () => {
  const input = Object.assign(Object.create(null), JSON.parse('{"__proto__":{"safe":1},"constructor":2,"prototype":3}'));
  const result = removeUndefined(input, { objectPrototype: 'ordinary' });
  expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
  for (const key of ['__proto__', 'constructor', 'prototype'])
    expect(Object.getOwnPropertyDescriptor(result, key)?.value).toEqual(input[key]);
  expect(Object.getPrototypeOf(removeUndefined(input))).toBeNull();
});
