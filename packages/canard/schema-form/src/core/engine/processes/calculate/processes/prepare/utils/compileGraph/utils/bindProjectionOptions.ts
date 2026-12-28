import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Bind the output options stated for one field; the last declaration that states an option wins. A field without
 * `omitEmpty` follows its position in the data (`omitsEmpty`), so nothing is bound for it.
 * @param graph - The compiled template; gains the field's options.
 * @param id - The field's local coordinate.
 * @param facets - Selected contributions in single-value setting order.
 */
export function bindProjectionOptions(
  graph: Graph,
  id: number,
  facets: readonly ContributionInput[],
): void {
  let omitEmpty: boolean | undefined;
  let omitTrailingEmpty: boolean | undefined;
  for (const facet of facets) {
    if ('omitEmpty' in facet) omitEmpty = facet.omitEmpty;
    if ('omitTrailingEmpty' in facet)
      omitTrailingEmpty = facet.omitTrailingEmpty;
  }
  if (omitEmpty !== undefined)
    (graph.omitEmpty ??= new Map()).set(id, omitEmpty);
  if (omitTrailingEmpty) (graph.omitTrailingEmpty ??= new Set()).add(id);
}
