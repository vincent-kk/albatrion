import { createHash } from 'node:crypto';

import { canonicalValue } from '../../step-reference/canonicalValue';

/**
 * Digest a set of observations without depending on object order or stack traces.
 * @param observations - Public discrepancies or rejected input records.
 * @returns A stable, order-independent observation signature.
 */
export function signature(observations: readonly unknown[]): string {
  const entries = observations.map((observation) =>
    JSON.stringify(canonicalValue(observation), (_, value: unknown) =>
      value === undefined
        ? { $probe: 'undefined' }
        : typeof value === 'number' && !Number.isFinite(value)
          ? { $probe: String(value) }
          : value,
    ),
  );
  return createHash('sha256').update(entries.sort().join('\n')).digest('hex');
}
