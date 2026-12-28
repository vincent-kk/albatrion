import { getValue } from '@winglet/json/pointer-manipulator';

import { isRecord } from './isRecord';
import type { Value } from './types';

/**
 * Read the published value at a canonical pointer, including opaque data keys.
 * @param output - The current projection of the form root.
 * @param path - Absolute pointer, or the empty pointer for the root.
 * @returns The value consumers see at the path, or undefined when absent.
 */
export function readFormOutput(output: Value, path: string): Value {
  if (path === '..') return undefined;
  if (path === '') return output;
  return isRecord(output) || Array.isArray(output)
    ? getValue(output, path)
    : undefined;
}
