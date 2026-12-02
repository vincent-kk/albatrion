import { keptSource } from '../keptSource';
import { listFields } from '../listFields';
import { selectedContainer } from '../selectedContainer';
import type { Reading, State, Value } from '../types';

/**
 * Publish kept sources without changing the final Solve's observation channels.
 * @param template - Structural schema.
 * @param root - Committed source tree.
 * @param readings - Snapshot whose kept-source view needs updating.
 * @param prune - Whether a path removed from storage leaves the snapshot.
 * @param staged - Exact opaque payloads visible to reactions before commit.
 */
export function refreshSources(
  template: Parameters<typeof listFields>[0],
  root: State['sources'],
  readings: Map<string, Reading>,
  prune = true,
  staged?: ReadonlyMap<number, Value>,
): void {
  const sources = new Map(
    listFields(template, root).map(({ slot }) => [slot.instance, slot]),
  );
  for (const [path, reading] of readings) {
    const slot = sources.get(reading.instance);
    if (slot)
      reading.keptSource = staged?.has(slot.id)
        ? staged.get(slot.id)
        : keptSource(
            slot,
            (reading.isLive ? reading.strategy : reading.keptStrategy) ===
              'terminal',
            reading.isLive ? selectedContainer(reading.types) : undefined,
          );
    else if (prune) readings.delete(path);
    else reading.keptSource = undefined;
  }
}
