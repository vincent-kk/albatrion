import type { ProjectedField } from '../../../types/projectedField';
import type { OrderedContributions } from '../recipes/OrderedContributions';
import { ChildFrontier } from './childFrontier';
import { readDefaultCapturePaths } from './defaultCapturePaths';
import { discoveryFrontiers } from './discoveryFrontiers';
import { hasTrailingMask } from './hasTrailingMask';
import { indexDefaultCapture } from './indexDefaultCapture';

/**
 * Record the paths a finished projection exposes to discovery and default capture.
 * @param field - Completed field whose direct children are already indexed
 * @param contributions - Ordered index when public and discovery routes coincide
 * @param readVersionChild - Resolve indexed child references in the observed version
 */
export function indexDiscoveryFrontier(
  field: ProjectedField,
  contributions?: OrderedContributions,
  readVersionChild?: (field: ProjectedField) => ProjectedField,
): void {
  if (contributions && !field.isClosing) {
    const paths = (channel: ChildFrontier): Iterable<ProjectedField> | undefined =>
      contributions.has(channel)
        ? { [Symbol.iterator]: function* () {
            for (const child of contributions.fields(channel))
              yield readVersionChild?.(child) ?? child;
          } }
        : undefined;
    installFrontier(field, paths(ChildFrontier.Array), paths(ChildFrontier.Recursive), paths(ChildFrontier.Trimmed));
    indexDefaultCapture(field, paths(ChildFrontier.Default), paths(ChildFrontier.Loaded));
    return;
  }
  const children = field.isClosing ? field.equationChildren ?? [] : field.children;
  let arrays: ProjectedField[] | undefined;
  let recursive: ProjectedField[] | undefined;
  let trimmed: ProjectedField[] | undefined;
  let defaultChildren: ProjectedField[] | undefined;
  let loadChildren: ProjectedField[] | undefined;
  const recordPublicPath = (child: ProjectedField) => {
    if (discoveryFrontiers.get(child)?.trimmed) (trimmed ??= []).push(child);
    const paths = readDefaultCapturePaths(child);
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
  installFrontier(field, arrays, recursive, trimmed);
  indexDefaultCapture(field, defaultChildren, loadChildren);
}

/** Install the ordered descendant paths plus any requests authored by the field. */
function installFrontier(
  field: ProjectedField,
  arrays?: Iterable<ProjectedField>,
  recursive?: Iterable<ProjectedField>,
  trimmed?: Iterable<ProjectedField>,
): void {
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
