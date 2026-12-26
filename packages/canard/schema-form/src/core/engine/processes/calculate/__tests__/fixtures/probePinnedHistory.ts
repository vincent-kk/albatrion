import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { encodePinnedValue } from './encodePinnedValue';

/** Longest text a probe keeps; a longer text is cut and marked with its full length. */
const PROBE_TEXT_LIMIT = 160;

/** Three short literal readings of a pinned history that is stored as its digest, so that a failure tells something. */
export interface PinnedHistoryProbes {
  /** Number of entries of every top-level field: an array's length, a record's key count, 1 otherwise. */
  counts: Record<string, number>;
  /** The first top-level field by name, as its canonical text (the reference counts in the comparison helpers). */
  first: Record<string, string>;
  /** The final entry of the last array field: its `outputValue` when it has one, otherwise the whole entry. */
  final: string;
}

/**
 * Read three short literal probes of a pinned history.
 * @param readings - The readings that are pinned; a value that is not a record is read as one field named `readings`
 * @returns The entry counts, the first named field and the final entry, each cut to 160 characters of canonical JSON
 */
export function probePinnedHistory(readings: unknown): PinnedHistoryProbes {
  const fields = isPlainObject(readings)
    ? Object.entries(readings)
    : [['readings', readings] as const];
  const counts: Record<string, number> = {};
  for (const [key, value] of fields)
    counts[key] = isArray(value)
      ? value.length
      : isPlainObject(value)
        ? Object.keys(value).length
        : 1;
  const [firstKey, firstValue] = fields[0] ?? ['readings', undefined];
  let entry: unknown;
  for (const [, value] of fields)
    if (isArray(value)) entry = value[value.length - 1];
  const final =
    isPlainObject(entry) && hasOwnProperty(entry, 'outputValue')
      ? entry.outputValue
      : entry;
  return {
    counts,
    first: { [firstKey]: clip(firstValue) },
    final: clip(final),
  };
}

/**
 * Canonical text of a value, cut to the probe limit.
 * @param value - Value to read
 * @returns Its JSON text, or its first characters followed by the full length
 */
function clip(value: unknown): string {
  const text = JSON.stringify(value, encodePinnedValue) ?? '[undefined]';
  return text.length <= PROBE_TEXT_LIMIT
    ? text
    : `${text.slice(0, PROBE_TEXT_LIMIT)}… (${text.length} characters)`;
}
