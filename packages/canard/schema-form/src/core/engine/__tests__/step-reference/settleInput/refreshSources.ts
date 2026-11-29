import { keptSource } from '../keptSource';
import { listFields } from '../listFields';
import type { Reading, State } from '../types';

/**
 * Publish kept sources without changing the final Solve's observation channels.
 * @param template - Structural schema.
 * @param root - Committed source tree.
 * @param readings - Snapshot whose kept-source view needs updating.
 * @param prune - Whether a path removed from storage leaves the snapshot.
 */
export function refreshSources(
  template: Parameters<typeof listFields>[0],
  root: State['sources'],
  readings: Map<string, Reading>,
  prune = true,
): void {
  const sources = new Map(
    listFields(template, root).map((field) => [field.path, field.slot]),
  );
  for (const [path, reading] of readings) {
    const slot = sources.get(path);
    if (slot) reading.keptSource = keptSource(slot);
    else if (prune) readings.delete(path);
    else reading.keptSource = undefined;
  }
}
