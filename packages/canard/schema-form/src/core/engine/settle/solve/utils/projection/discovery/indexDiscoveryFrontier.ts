import type { ProjectedField } from '../../../types/projectedField';
import { defaultCapturePaths } from './defaultCapturePaths';
import { discoveryFrontiers } from './discoveryFrontiers';
import { hasTrailingMask } from './hasTrailingMask';
import { indexDefaultCapture } from './indexDefaultCapture';

/**
 * Record the paths a finished projection exposes to discovery and default capture.
 * @param field - Completed field whose direct children are already indexed
 */
export function indexDiscoveryFrontier(field: ProjectedField): void {
  const children = field.isClosing ? field.equationChildren ?? [] : field.children;
  let arrays: ProjectedField[] | undefined;
  let recursive: ProjectedField[] | undefined;
  let trimmed: ProjectedField[] | undefined;
  let defaultChildren: ProjectedField[] | undefined;
  let loadChildren: ProjectedField[] | undefined;
  const recordPublicPath = (child: ProjectedField) => {
    if (discoveryFrontiers.get(child)?.trimmed) (trimmed ??= []).push(child);
    const paths = defaultCapturePaths.get(child);
    if (paths?.hasOrdinaryCandidate) (defaultChildren ??= []).push(child);
    if (paths) (loadChildren ??= []).push(child);
  };
  for (const child of children) {
    const descendants = discoveryFrontiers.get(child);
    if (descendants?.arrays) (arrays ??= []).push(child);
    if (descendants?.recursive) (recursive ??= []).push(child);
    if (!field.isClosing) recordPublicPath(child);
  }
  if (field.isClosing)
    for (const child of field.children) recordPublicPath(child);
  const { array, recursion } = field;
  const frontier = {
    ...((arrays ||
      (array?.hasRepeatedItems && array.requestedLength > array.boundLength)) && { arrays: arrays ?? [] }),
    ...((recursive || recursion) && { recursive: recursive ?? [] }),
    ...((trimmed || hasTrailingMask(field)) && { trimmed: trimmed ?? [] }),
  };
  if (frontier.arrays || frontier.recursive || frontier.trimmed)
    discoveryFrontiers.set(field, frontier);
  indexDefaultCapture(field, defaultChildren, loadChildren);
}
