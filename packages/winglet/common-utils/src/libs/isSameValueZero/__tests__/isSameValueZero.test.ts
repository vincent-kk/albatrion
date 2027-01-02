import { expect, it } from 'vitest';

import { isSameValueZero } from '../isSameValueZero';

it('equates NaN and signed zero without coercing primitive values', () => {
  expect(isSameValueZero(NaN, NaN)).toBe(true);
  expect(isSameValueZero(-0, 0)).toBe(true);
  expect(isSameValueZero(0n, 0)).toBe(false);
  expect(isSameValueZero(Symbol('key'), Symbol('key'))).toBe(false);
});

it('uses reference identity for objects and functions', () => {
  const value = Object(1);
  const getter = () => 1;
  expect(isSameValueZero(value, value)).toBe(true);
  expect(isSameValueZero(value, Object(1))).toBe(false);
  expect(isSameValueZero(getter, () => 1)).toBe(false);
});
