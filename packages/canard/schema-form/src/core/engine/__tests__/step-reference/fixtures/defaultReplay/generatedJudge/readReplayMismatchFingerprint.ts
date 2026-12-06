import { createHash } from 'node:crypto';

import type { GeneratedReplayMismatch } from './readGeneratedReplayChecks';

/**
 * Pin all comparator failures and both original operands for a known-red seed.
 * @param mismatches - Ordered failing comparisons including their operands
 * @returns SHA-256 of the serialized comparison evidence
 */
export function readReplayMismatchFingerprint(mismatches: readonly GeneratedReplayMismatch[]): string {
  const encoded = JSON.stringify(mismatches, (_key, value: unknown) => {
    if (value === undefined) return { $replay: 'undefined' };
    if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0)))
      return { $replay: Object.is(value, -0) ? '-0' : String(value) };
    return value;
  });
  return createHash('sha256').update(encoded).digest('hex');
}
