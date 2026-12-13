import type { PublishedReadings } from '../../../../types/solvedState';

/**
 * Snapshot each field's semantic data, replacing authored callbacks with a callable marker.
 * @param solution - Completed or diagnostic view before subsequent writes
 * @returns Field contents in the allocator's iteration order
 */
export function readSolutionFields(solution: PublishedReadings): unknown[] {
  return [...solution.fields].map(([instance, reading]) => [
    instance,
    normalizeReading(reading, new Set()),
  ]);
}

function normalizeReading(value: unknown, ancestors: Set<object>): unknown {
  if (typeof value === 'function') return { callable: true };
  if (!value || typeof value !== 'object' || value instanceof Date)
    return value;
  if (ancestors.has(value)) return { recursive: true };
  ancestors.add(value);
  const normalize = (entry: unknown) => normalizeReading(entry, ancestors);
  const snapshot = Array.isArray(value)
    ? value.map(normalize)
    : value instanceof Map
      ? {
          entries: [...value].map(([key, entry]) => [
            normalize(key),
            normalize(entry),
          ]),
        }
      : value instanceof Set
        ? { members: [...value].map(normalize) }
        : Object.fromEntries(
            Object.entries(value).map(([key, entry]) => [
              key,
              normalizeReading(entry, ancestors),
            ]),
          );
  ancestors.delete(value);
  return snapshot;
}
