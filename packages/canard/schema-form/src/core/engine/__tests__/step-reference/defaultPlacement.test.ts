import { expect, it } from 'vitest';

import { defaultPlacements } from './defaultPlacements';
import {
  fieldInjectionPair,
  injectControlPlacements,
} from './injectControlPlacements';
import { play } from './play';

it.each([
  ['node', 'fields', 'node'],
  ['node', 'fragment', 'fragment'],
  ['fields', 'fragment', 'fragment'],
] as const)(
  'chooses between %s and %s defaults by declaration order',
  (first, second, value) => {
    const result = play(defaultPlacements(first, second), {});
    expect(result.readings.get('')?.output).toEqual({ value });
  },
);

it.each([
  ['node', 'fields'],
  ['node', 'fragment'],
  ['fields', 'fragment'],
] as const)(
  'rejects an injectTo pair in %s and %s control groups',
  (first, second) => {
    expect(() => play(injectControlPlacements(first, second), {})).toThrow(
      'Outside the reference: injectTo',
    );
  },
);

it('orders two injections on the same field by their schema declarations', () => {
  const result = play(fieldInjectionPair, { source: 'input' });
  expect(result.readings.get('')?.output).toEqual({
    source: 'input',
    target: 'fragment property',
  });
});
