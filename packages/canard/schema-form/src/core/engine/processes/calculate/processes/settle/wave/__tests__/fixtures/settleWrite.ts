import { expect } from 'vitest';

import { fireHandler } from './fireHandler';

/** What one return of a handler does to a form, for `it.each`. */
export type WriteCase = [
  title: string,
  properties: Readonly<Record<string, unknown>>,
  initial: object,
  write: unknown,
  output: object,
  first?: 'load',
];

/**
 * Let a handler return its entries once and expect the value of the form, without an error.
 * @param each - The case.
 */
export function settleWrite(
  ...[, properties, initial, write, output, first]: WriteCase
): void {
  const { error, ...form } = fireHandler(properties, initial, write, first);
  expect(error).toBeUndefined();
  expect(form.output).toEqual(output);
}
