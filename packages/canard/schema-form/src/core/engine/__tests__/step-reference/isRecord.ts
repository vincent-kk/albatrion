import { isPlainObject } from '@winglet/common-utils/filter';

import type { Value } from './types';

/**
 * Recognize the plain objects that the reference can decompose.
 * @param value - Candidate input or expression result.
 * @returns Whether the value is a plain record used as a container.
 */
export function isRecord(value: Value): value is Record<string, unknown> {
  return isPlainObject<Record<string, unknown>>(value);
}
