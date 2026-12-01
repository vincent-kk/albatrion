import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from './append';
import type { FillOptions } from './fillMissing';
import { isRecord } from './isRecord';
import type { Value } from './types';

/**
 * Collect entries a default itself supplies, excluding protected earlier inputs.
 * @param value - The selected schema default.
 * @param before - Earlier initial entries under this address.
 * @param options - Existing array bounds and permissible object keys.
 * @param path - Absolute address of the proposed default or subentry.
 * @returns The part of the value owned by this default.
 */
export function loadDefaultEntries(
  value: Value,
  before: Value,
  options: FillOptions,
  path: string,
): Value {
  if (before === undefined || options.acceptsHeld?.(path, before) === false)
    return value;
  if (options.isTerminal?.(path)) return undefined;
  if (Array.isArray(value) && Array.isArray(before)) {
    const entries = Array.from(
      { length: Math.min(value.length, options.limit?.(path) ?? Infinity) },
      (_, index) =>
        loadDefaultEntries(
          value[index],
          before[index],
          options,
          append(path, String(index)),
        ),
    );
    return entries.some((entry) => entry !== undefined) ? entries : undefined;
  }
  if (!isRecord(value) || !isRecord(before)) return undefined;
  const entries = Object.entries(value).flatMap(([key, child]) => {
    if (options.allowsKey?.(path, key) === false) return [];
    const supplied = loadDefaultEntries(
      child,
      hasOwnProperty(before, key) ? before[key] : undefined,
      options,
      append(path, key),
    );
    return supplied === undefined ? [] : [[key, supplied]];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
}
