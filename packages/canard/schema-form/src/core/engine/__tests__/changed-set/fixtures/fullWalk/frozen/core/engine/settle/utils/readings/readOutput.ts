// Frozen for judge W from src/core/engine/settle/utils/readings/readOutput.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { parsePointerSegments } from '../../../../../helpers/jsonPointer/utils/parsePointerSegments';

import { isCanonicalArrayIndex } from '../../../utils/paths/isCanonicalArrayIndex';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';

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
