import type { Kind, Value } from './types';

/** Scalar kinds whose subsets exercise every conversion precedence. */
export const scalarKinds: readonly Kind[] = [
  'string',
  'number',
  'integer',
  'boolean',
];

/** Representative scalar sources and incompatible container sources. */
export const scalarSources: readonly Value[] = [
  0,
  -0,
  1,
  2,
  2.5,
  true,
  false,
  '',
  '0',
  '1',
  '2',
  '2.5',
  'true',
  'false',
  'abc',
  NaN,
  null,
  {},
  [],
];

/**
 * Enumerate the nonempty selections of the kinds in every order.
 * @param remaining - Distinct kinds eligible for the next position.
 * @returns Each ordered list once.
 */
export function scalarOrders(remaining: readonly Kind[]): Kind[][] {
  return remaining.flatMap((kind) => [
    [kind],
    ...scalarOrders(remaining.filter((other) => other !== kind)).map((tail) => [
      kind,
      ...tail,
    ]),
  ]);
}
