import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from './append';
import { isRecord } from './isRecord';
import type { Value } from './types';

/** How a fill treats opaque keys and positional length bounds. */
export interface FillOptions {
  /** Whether an initial entry at this pointer protects its supplied value. */
  acceptsHeld?: (path: string, value: Value) => boolean;
  /** Keep each held opaque extra as a unit. */
  shallow?: boolean;
  /** Maximum length of an initialized array at this absolute pointer. */
  limit?: (path: string) => number | undefined;
  /** Whether a proposed key has a place in the initialized object. */
  allowsKey?: (path: string, key: string) => boolean;
  /** Whether the held field protects its whole value during a load. */
  isTerminal?: (path: string) => boolean;
}

/**
 * Fill the unprotected parts of a value from a proposed write.
 * @param held - Contents to preserve over the proposal.
 * @param proposed - Data to use for the remaining entries.
 * @param options - Opaque merge or initialized container shape rules.
 * @param path - Absolute pointer at which this merge starts.
 * @returns The filled value, or the held reference if the shapes cannot be combined.
 */
export function fillMissing(
  held: Value,
  proposed: Value,
  options?: FillOptions,
  path = '',
): Value {
  if (
    held === undefined ||
    (proposed !== undefined && options?.acceptsHeld?.(path, held) === false)
  )
    return proposed;
  if (options?.isTerminal?.(path)) return held;
  if (Array.isArray(held) && Array.isArray(proposed))
    return Array.from(
      {
        length: Math.min(
          Math.max(held.length, proposed.length),
          options?.limit?.(path) ?? Infinity,
        ),
      },
      (_, index) =>
        fillMissing(
          held[index],
          proposed[index],
          options,
          append(path, String(index)),
        ),
    );
  if (!isRecord(held) || !isRecord(proposed)) return held;
  return {
    ...Object.fromEntries(
      Object.entries(proposed).filter(
        ([key, value]) =>
          value !== undefined && (options?.allowsKey?.(path, key) ?? true),
      ),
    ),
    ...Object.fromEntries(
      Object.entries(held)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => [
          key,
          options?.shallow
            ? value
            : fillMissing(
                value,
                hasOwnProperty(proposed, key) ? proposed[key] : undefined,
                options,
                append(path, key),
              ),
        ]),
    ),
  };
}
