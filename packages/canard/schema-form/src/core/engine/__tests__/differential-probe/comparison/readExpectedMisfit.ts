import { isArray } from '@winglet/common-utils/filter';

import { JSONPointer, resolvePointer } from '@/schema-form/helpers/jsonPointer';

import { readInput } from '../../step-reference/readInput';
import type { Reading, Result } from '../../step-reference/types';

/**
 * Judge the lamp from the oracle's raw source and effective kinds.
 * @param result - Published reference boundary, including the parent reading.
 * @param path - Address of the live field.
 * @param reading - Reference's source and selected kinds at this address.
 * @returns Whether a present source is rejected, excluding virtuals and empty leaf items.
 */
export function readExpectedMisfit(
  result: Result,
  path: string,
  reading: Reading,
): boolean {
  const { keptSource, nodeType, types } = reading;
  const parent = path
    ? result.readings.get(resolvePointer(path, JSONPointer.Parent))
    : undefined;
  const isEmptyItem =
    keptSource === null &&
    parent &&
    isArray(parent.value) &&
    !types.includes('null') &&
    !types.includes('array') &&
    !types.includes('object');
  return (
    nodeType !== 'virtual' &&
    keptSource !== undefined &&
    !isEmptyItem &&
    readInput(keptSource, types) === undefined
  );
}
