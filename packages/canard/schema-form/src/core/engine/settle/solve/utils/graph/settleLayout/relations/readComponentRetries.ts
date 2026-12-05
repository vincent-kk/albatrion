import type { ComponentRetry } from './componentEntries';
import type { LayoutRelation } from './layoutRelation';
import { readComponentRetry } from './readComponentRetry';

/**
 * Read the recorded obligations once for both readiness and link updates.
 * @param graph - Layout that supplied the prior registers
 * @returns Recorded links by component ordinal, or absence for an empty chain
 */
export function readComponentRetries(
  graph: LayoutRelation,
): ReadonlyMap<number, ComponentRetry> | undefined {
  const { componentEntries, retryOrdinal } = graph;
  if (retryOrdinal === undefined) return undefined;
  const retries = new Map<number, ComponentRetry>();
  let ordinal = retryOrdinal;
  while (ordinal >= 0) {
    const retry = readComponentRetry(componentEntries[ordinal], graph.readerIds.length);
    if (!retry) throw new Error('Invalid component retry link');
    retries.set(ordinal, retry);
    ordinal = retry.next;
  }
  return retries;
}
