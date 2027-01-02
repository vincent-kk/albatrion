import { isArray } from '@winglet/common-utils/filter';

import type { Reading } from '../../../../structures/contract/types/calculator';

/**
 * Read how many items the value of a reading has.
 * @param reading - The reading; undefined for a record that enters.
 * @returns The number, or undefined where the value is no list.
 */
export function readListLength(reading: Reading | undefined): number | undefined {
  return reading && isArray(reading.source) ? reading.source.length : undefined;
}
