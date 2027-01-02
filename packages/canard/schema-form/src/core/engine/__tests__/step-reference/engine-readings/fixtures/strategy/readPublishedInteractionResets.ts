import { readClearedInteractionPaths } from '../../../../fixtures/readClearedInteractionPaths';
import type { PublishedInteractionOutcome } from './types';

/**
 * Read the distinct predicate clears from the publications in one comparison boundary.
 * @param outcomes - Completed outcomes in publication order for the member or outer batch.
 * @returns Sorted current paths of cleared lifetimes still live at the endpoint.
 */
export function readPublishedInteractionResets(
  outcomes: readonly PublishedInteractionOutcome[],
): string[] {
  const endpoint = outcomes.at(-1);
  if (!endpoint) return [];
  const instances = new Set<number>();
  for (const { clearedInteractions } of outcomes)
    for (const instance of clearedInteractions) instances.add(instance);
  return readClearedInteractionPaths(
    instances,
    endpoint.published.fields,
  ).filter((path) => path !== undefined);
}
