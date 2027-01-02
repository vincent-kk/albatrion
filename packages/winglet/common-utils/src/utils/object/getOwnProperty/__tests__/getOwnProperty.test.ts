import { expect, it, vi } from 'vitest';

import { getOwnProperty } from '../getOwnProperty';

it('blocks inherited keys and reads own keys of every kind', () => {
  const symbol = Symbol('key');
  const value = { __proto__: null, constructor: 1, [2]: true, [symbol]: 'own' };
  expect(getOwnProperty({}, 'toString')).toBeUndefined();
  expect(getOwnProperty(Object.create({ inherited: 1 }), 'inherited')).toBeUndefined();
  expect(getOwnProperty(value, 'constructor')).toBe(1);
  expect(getOwnProperty(value, 2)).toBe(true);
  expect(getOwnProperty(value, symbol)).toBe('own');
  expect(getOwnProperty({ ['__proto__']: undefined }, '__proto__')).toBeUndefined();
});

it('calls an own accessor once and propagates its error', () => {
  const error = new Error('getter');
  const read = vi.fn(() => { throw error; });
  const value = Object.defineProperty({}, 'own', { get: read });
  expect(() => getOwnProperty(value, 'own')).toThrow(error);
  expect(read).toHaveBeenCalledTimes(1);
});
