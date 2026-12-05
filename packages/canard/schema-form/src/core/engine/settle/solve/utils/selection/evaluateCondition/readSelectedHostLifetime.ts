import type { InstanceId } from '../../../../types/address';
import type { CheckpointVersion } from '../../projection/candidate/rows/CheckpointRows';

/**
 * Attach a provisional proof to the lifetime selected for its typed holder.
 * @param pages - Sealed occurrence rows following the proof's evaluation
 * @param slot - Exact holder slot from the evidence
 * @param template - Selected holder binding supplied before allocation
 * @returns The same holder's allocated lifetime when it was admitted
 */
export function readSelectedHostLifetime(
  pages: CheckpointVersion | undefined,
  slot: unknown,
  template: unknown,
): InstanceId | undefined {
  const address = typeof slot === 'string' ? pages?.slots.get(slot) : undefined;
  const row = address === undefined ? undefined : pages?.rows.read(address);
  return row && row.template.id === template ? row.reading?.instance : undefined;
}
