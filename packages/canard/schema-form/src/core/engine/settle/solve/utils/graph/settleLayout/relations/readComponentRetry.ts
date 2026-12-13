import type { ComponentEntry, ComponentRetry } from './componentEntries';

/**
 * Unpack the pending obligation from a known relation coordinate.
 * @param entry - Component address from the retry chain
 * @param width - Number of occurrence addresses in the relation
 * @returns Obligation and next link, or absence after withdrawal
 */
export function readComponentRetry(entry: ComponentEntry | undefined, width: number): ComponentRetry | undefined {
  if (entry === undefined) return undefined;
  if (typeof entry !== 'number') return entry.retry;
  if (entry >= 0) return undefined;
  const retry = Math.floor((-entry - 1) / width);
  return {
    reason: retry % 2 === 0 ? 'declaration retry' : 'uncertified sweep',
    next: Math.floor(retry / 2) - 1,
  };
}
