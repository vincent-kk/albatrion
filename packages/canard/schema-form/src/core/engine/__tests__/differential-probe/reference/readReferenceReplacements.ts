import type { Result, State } from '../../step-reference/types';

/**
 * Read same-address replacement from the independent reference lifetime index.
 * @param previous - Reference state at entry, absent before the initial mount.
 * @param result - Reference endpoint including the published diagnostic view when present.
 * @param reload - A whole-form load uses same-address, same-kind correspondence.
 * @returns Ordered departure and entry at each replaced live address.
 */
export function readReferenceReplacements(
  previous: State | undefined,
  result: Result,
  reload: boolean,
) {
  const replacements = new Map<string, readonly ['departure', 'entry']>();
  for (const [path, before] of previous?.failedReadings ??
    previous?.committed ??
    []) {
    const after = result.readings.get(path);
    if (!before.isLive || !after?.isLive) continue;
    if (
      reload
        ? before.nodeType !== after.nodeType
        : before.instance !== after.instance
    )
      replacements.set(path, ['departure', 'entry']);
  }
  return replacements;
}
