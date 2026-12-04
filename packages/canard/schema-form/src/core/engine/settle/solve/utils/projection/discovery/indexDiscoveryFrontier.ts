import type { ProjectedField } from '../../../types/projectedField';
import { discoveryFrontiers } from './discoveryFrontiers';
import { hasTrailingMask } from './hasTrailingMask';

/**
 * Store only the three frontiers that a finished projection can expose to discovery.
 * @param field - Completed field whose direct children are already indexed
 */
export function indexDiscoveryFrontier(field: ProjectedField): void {
  const children = field.isClosing ? field.equationChildren ?? [] : field.children;
  let arrays: ProjectedField[] | undefined;
  let recursive: ProjectedField[] | undefined;
  let trimmed: ProjectedField[] | undefined;
  for (const child of children) {
    const descendants = discoveryFrontiers.get(child);
    if (descendants?.arrays) (arrays ??= []).push(child);
    if (descendants?.recursive) (recursive ??= []).push(child);
    if (!field.isClosing && descendants?.trimmed) (trimmed ??= []).push(child);
  }
  if (field.isClosing)
    for (const child of field.children)
      if (discoveryFrontiers.get(child)?.trimmed) (trimmed ??= []).push(child);
  const { array, recursion } = field;
  const frontier = {
    ...((arrays ||
      (array?.hasRepeatedItems && array.requestedLength > array.boundLength)) && { arrays: arrays ?? [] }),
    ...((recursive || recursion) && { recursive: recursive ?? [] }),
    ...((trimmed || hasTrailingMask(field)) && { trimmed: trimmed ?? [] }),
  };
  if (frontier.arrays || frontier.recursive || frontier.trimmed)
    discoveryFrontiers.set(field, frontier);
}
