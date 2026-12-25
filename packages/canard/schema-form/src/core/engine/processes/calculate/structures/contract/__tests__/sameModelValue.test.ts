import { describe, expect, it } from 'vitest';

import { sameModelValue } from '../utils/readings/sameModelValue';

const symbol = Symbol('key');
const date = new Date(0);
/** An array of one empty position. */
const hole = new Array<unknown>(1);

/** Nest a value in objects and arrays by turns, far deeper than a recursive comparison can go. */
const nest = (value: unknown): unknown => {
  let nested = value;
  for (let depth = 0; depth < 100_000; depth++) nested = depth % 2 ? [nested] : { nested };
  return nested;
};
const hidden = (value: unknown): object =>
  Object.defineProperty({}, 'key', { value, enumerable: false });

describe('sameModelValue', () => {
  it.each<[title: string, left: unknown, right: unknown]>([
    ['NaN in a list', [NaN], [NaN]],
    ['zeros of both signs', { a: 0 }, { a: -0 }],
    ['empty positions', [1, ...hole], [1, ...hole]],
    ['two empty positions', hole, new Array(1)],
    ['keys in another order', { a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 }],
    ['a symbol key', { [symbol]: [1] }, { [symbol]: [1] }],
    ['a key that is not enumerable', hidden([1]), hidden([1])],
    ['an object without a prototype', Object.assign(Object.create(null), { a: 1 }), { a: 1 }],
    ['one opaque object', { a: date }, { a: date }],
    ['a deep value', nest(1), nest(1)],
  ])('is the same for %s', (_title, left, right) => {
    expect(sameModelValue(left, right)).toBe(true);
    expect(sameModelValue(right, left)).toBe(true);
  });

  it.each<[title: string, left: unknown, right: unknown]>([
    ['an empty position and undefined', hole, [undefined]],
    ['an absent key and undefined', { a: 1 }, { a: 1, b: undefined }],
    ['another key without a value', { a: undefined }, { b: undefined }],
    ['a key named after an inherited member', { toString: Object.prototype.toString }, { b: 1 }],
    ['the value of a symbol key', { [symbol]: 1 }, { [symbol]: 2 }],
    ['a key that is not enumerable', hidden(1), hidden(2)],
    ['an additional symbol key', { a: 1 }, { a: 1, [symbol]: 1 }],
    ['the length of a list', [1], [1, 2]],
    ['a list and an object', [], {}],
    ['null and an object', { a: null }, { a: {} }],
    ['NaN and undefined', [NaN], [undefined]],
    ['two opaque objects of equal content', { a: new Date(0) }, { a: date }],
    ['a change after equal members', { a: [1], b: [2], c: [3] }, { a: [1], b: [9], c: [3] }],
    ['the end of a deep value', nest(1), nest(2)],
  ])('is not the same for %s', (_title, left, right) => {
    expect(sameModelValue(left, right)).toBe(false);
    expect(sameModelValue(right, left)).toBe(false);
  });

  it('reads the order of the keys at any depth only when the consumer does', () => {
    const left = [{ a: 1, b: { c: 2, d: 3 } }];
    const right = [{ a: 1, b: { d: 3, c: 2 } }];
    expect(sameModelValue(left, right)).toBe(true);
    expect(sameModelValue(left, right, true)).toBe(false);
    expect(sameModelValue(left, structuredClone(left), true)).toBe(true);
  });
});
