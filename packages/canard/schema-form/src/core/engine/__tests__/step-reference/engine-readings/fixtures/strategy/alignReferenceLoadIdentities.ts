import type { Result, State } from '../../../types';

/**
 * Carry only continuously live identities across the reference's fresh load numbering.
 * @param previous - Reference entry state, absent on the first mount.
 * @param result - Fresh reference load result.
 * @param prior - Earlier boundary addresses in the previous numbering.
 * @returns Surviving addresses indexed by the reference's own new lifetime IDs.
 */
export function alignReferenceLoadIdentities(
  previous: State | undefined,
  result: Result,
  prior: ReadonlyMap<number, string>,
): Map<number, string> {
  const before = previous?.failedReadings ?? previous?.committed;
  const identities = new Map<number, string>();
  for (const [path, reading] of result.readings) {
    const old = before?.get(path);
    if (!reading.isLive || !old?.isLive || old.nodeType !== reading.nodeType)
      continue;
    const address = prior.get(old.instance);
    if (address !== undefined) identities.set(reading.instance, address);
  }
  return identities;
}
