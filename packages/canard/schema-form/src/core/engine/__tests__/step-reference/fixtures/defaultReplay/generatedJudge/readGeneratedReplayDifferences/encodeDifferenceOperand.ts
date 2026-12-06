import { isArray } from '@winglet/common-utils/filter';

import { encodeReplayData } from '../../encodeReplayData';

/** @param value - An operand. @returns Scalars as read and structured operands in the replay encoding. */
export function encodeDifferenceOperand(value: unknown): unknown {
  if (typeof value === 'symbol') return encodeReplayData(value);
  if (!value || (typeof value !== 'object' && typeof value !== 'function')) return value;
  // Tagged arrays in replay captures already encode Maps, Sets, objects and functions.
  if (isArray(value) && typeof value[0] === 'string' &&
    ['object', 'dictionary', 'array', 'map', 'set', 'date', 'regexp', 'error', 'ref', 'opaque', 'callable'].includes(value[0]))
    return value;
  return isArray(value) ? value.map(encodeDifferenceOperand) : encodeReplayData(value);
}
