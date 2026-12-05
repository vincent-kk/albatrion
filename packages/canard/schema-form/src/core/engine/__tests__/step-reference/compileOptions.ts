import { OutsideReferenceError } from './OutsideReferenceError';
import { isRecord } from './isRecord';
import type { Facets } from './types';

/**
 * Read the two authored projection options with defined calculation semantics.
 * @param input - The field or overlay options.
 * @returns The supported settings, leaving absent options unspecified.
 */
export function compileOptions(
  input: unknown,
): Pick<Facets, 'omitEmpty' | 'omitTrailingEmpty'> {
  if (!isRecord(input)) throw new OutsideReferenceError('options');
  const result: Pick<Facets, 'omitEmpty' | 'omitTrailingEmpty'> = {};
  for (const name of Object.getOwnPropertyNames(input)) {
    const value = input[name];
    if (name === 'virtual' && isRecord(value)) continue;
    if (
      name === 'terminal' &&
      (typeof value === 'boolean' || value === undefined)
    )
      continue;
    if (
      (name !== 'omitEmpty' && name !== 'omitTrailingEmpty') ||
      (typeof value !== 'boolean' && value !== undefined)
    )
      throw new OutsideReferenceError('options.' + name);
    result[name] = value;
  }
  return result;
}
