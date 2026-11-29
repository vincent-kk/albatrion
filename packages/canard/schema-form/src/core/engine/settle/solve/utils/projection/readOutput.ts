import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type { ModelValue } from '../../../types/modelData';
import { isCanonicalArrayIndex } from '../../../../utils/paths/isCanonicalArrayIndex';

/**
 * Read an own-key address on the actual published value.
 * @param output - Projected root output
 * @param pointer - Canonical pointer resolved from an expression occurrence
 * @returns Published value or undefined when absent
 */
export const readOutput = (output: ModelValue, pointer: string): ModelValue => {
  let value: ModelValue = output;
  for (const name of parsePointerSegments(pointer)) {
    if (
      typeof name !== 'string' ||
      value === null ||
      typeof value !== 'object' ||
      !hasOwnProperty(value, name)
    )
      return undefined;
    value = isArray(value)
      ? isCanonicalArrayIndex(name)
        ? value[Number(name)]
        : undefined
      : value[name];
  }
  return value;
};
