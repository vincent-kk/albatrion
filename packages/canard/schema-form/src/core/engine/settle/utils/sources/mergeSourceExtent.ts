import type { SourceExtent } from '../../types/sourceExtent';

/**
 * Combine two extents recorded at one source within one edit layer.
 * @param prior - The extent already recorded there, or undefined when the source had no edit in this layer
 * @param next - The extent of the new edit
 * @returns `whole` if either is whole, the other one if either is `none`, else the union of the named entries
 */
export function mergeSourceExtent(prior: SourceExtent | undefined, next: SourceExtent): SourceExtent {
  if (prior === undefined || prior === 'none') return next;
  if (next === 'none') return prior;
  if (prior === 'whole' || next === 'whole') return 'whole';
  return [...new Set([...prior, ...next])];
}
