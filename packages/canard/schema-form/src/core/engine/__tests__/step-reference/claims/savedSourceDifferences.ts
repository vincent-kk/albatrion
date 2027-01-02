import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from '../append';
import { isRecord } from '../isRecord';
import { same } from '../same';

/** A source entry or container presence the reload did not keep. */
export interface SourceDifference {
  /** Pointer into the saved output. */
  path: string;
  /** Value submitted as fresh input. */
  original: unknown;
  /** Retained raw value, before gates and interpretation. */
  replayed: unknown;
}

/**
 * Compare submitted presence, keys and indices against the new raw sources.
 * @param saved - Committed live output passed into a fresh load.
 * @param raw - Reconstructed source tree of that load, including inactive sources.
 * @param path - Current pointer, starting at the root.
 * @returns Exactly the supplied places whose source changed.
 */
export function savedSourceDifferences(
  saved: unknown,
  raw: unknown,
  path = '',
): SourceDifference[] {
  if (saved === undefined || same(saved, raw)) return [];
  if (Array.isArray(saved) && Array.isArray(raw))
    return saved.flatMap((value, index) =>
      savedSourceDifferences(value, raw[index], append(path, String(index))),
    );
  if (isRecord(saved) && isRecord(raw))
    return Object.entries(saved).flatMap(([key, value]) =>
      savedSourceDifferences(
        value,
        hasOwnProperty(raw, key) ? raw[key] : undefined,
        append(path, key),
      ),
    );
  return [{ path, original: saved, replayed: raw }];
}
