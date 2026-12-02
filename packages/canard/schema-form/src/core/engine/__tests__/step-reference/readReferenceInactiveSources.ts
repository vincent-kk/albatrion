import { isRecord } from './isRecord';
import type { Reading } from './types';

/**
 * Project reference-owned kept sources into the same address domain as a public listing.
 * @param readings - Readings of this reference endpoint, including inactive slots.
 * @returns Retained source entries, ancestor first.
 */
export function readReferenceInactiveSources(
  readings: ReadonlyMap<string, Reading>,
): Map<string, unknown> {
  const sources = new Map<string, unknown>();
  const packed = new Set<string>();
  const entries = [...readings].sort(
    ([left], [right]) => left.length - right.length,
  );
  for (const [path, reading] of entries) {
    const { keptSource, keptStrategy, isLive, nodeType } = reading;
    // Extent-only and trial slots have no kept source in this reading.
    if (!path || isLive || nodeType === 'virtual' || keptSource === undefined)
      continue;
    // A branch record is scaffolding for sources held at its child addresses.
    const isRecordSource = isRecord(keptSource);
    const canHaveBranchStorage =
      nodeType === 'object' ||
      nodeType === 'array' ||
      (nodeType === 'union' &&
        (reading.types.includes('object') || reading.types.includes('array')));
    if (isRecordSource && keptStrategy !== 'terminal' && canHaveBranchStorage)
      continue;
    let ancestor = path.slice(0, path.lastIndexOf('/'));
    while (ancestor && !packed.has(ancestor))
      ancestor = ancestor.slice(0, ancestor.lastIndexOf('/'));
    if (ancestor) continue;
    sources.set(path, keptSource);
    if (Array.isArray(keptSource) || isRecordSource) packed.add(path);
  }
  return sources;
}
