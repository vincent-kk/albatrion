import { expect, it } from 'vitest';

import { equals } from '../equals';
import { stableEquals } from '../utils/stableEquals';

it('compares typed array indices even when their keys are omitted', () => {
  const left = new Uint8Array([1, 2]);
  const right = new Uint8Array([9, 2]);
  expect(equals(left, right, ['0'])).toBe(false);
  expect(equals(new Uint8Array(0), new Uint8Array([1]), new Set(['0']))).toBe(false);
});

it('compares typed array values with SameValueZero and omits extra own keys', () => {
  const left = Object.assign(new Float64Array([-0, NaN]), { '01': 'left' });
  const right = Object.assign(new Float64Array([0, NaN]), { '01': 'right' });
  expect(equals(left, right)).toBe(false);
  expect(equals(left, right, ['01'])).toBe(true);
});

it.each([equals, stableEquals])('treats opaque and spoofed values by reference', (compare) => {
  for (const make of [
    () => new WeakMap(),
    () => new WeakSet(),
    () => Promise.resolve(1),
    () => ({ [Symbol.toStringTag]: 'Date' }),
    () => ({ [Symbol.toStringTag]: 'Custom' }),
  ]) {
    const first = make();
    expect(compare(first, first)).toBe(true);
    expect(compare(first, make())).toBe(false);
  }
});

it.each([equals, stableEquals])('reads actual Map entries and size', (compare) => {
  const right = new Map([['key', 2]]);
  Object.defineProperty(right, 'size', { get() { throw new Error('override'); } });
  right.get = () => 1;
  right.has = () => false;
  right[Symbol.iterator] = () => { throw new Error('iterator override'); };
  expect(compare(new Map([['key', 1]]), right)).toBe(false);
  expect(compare(right, new Map([['key', 2]]))).toBe(true);
});

it('does not structurally compare arrays advertising an unrelated built-in tag', () => {
  const left = Object.assign([1], { [Symbol.toStringTag]: 'Date' });
  const right = Object.assign([1], { [Symbol.toStringTag]: 'Date' });
  expect(equals(left, right)).toBe(false);
  expect(equals(left, left)).toBe(true);
});

it('distinguishes absent Error slots from own undefined and honors omit', () => {
  const left = new Error('failure');
  const right = Object.defineProperty(new Error('failure'), 'cause', { value: undefined });
  expect(equals(left, right)).toBe(false);
  expect(equals(left, right, ['cause'])).toBe(true);
});

it.each([equals, stableEquals])('compares deep Map chains and reads a mismatch after a back edge', (compare) => {
  const make = (value: number) => {
    const root = { next: {} as unknown, value };
    let nested: unknown = root;
    for (let depth = 0; depth < 6000; depth++) nested = new Map([['next', nested]]);
    root.next = nested;
    return root;
  };
  expect(compare(make(1), make(1))).toBe(true);
  expect(compare(make(1), make(2))).toBe(false);
});

it.each([equals, stableEquals])('rejects detached buffers with no readable bytes', (compare) => {
  const left = new ArrayBuffer(1);
  const right = new ArrayBuffer(1);
  structuredClone(left, { transfer: [left] });
  structuredClone(right, { transfer: [right] });
  expect(compare(left, left)).toBe(true);
  expect(compare(left, right)).toBe(false);
});
