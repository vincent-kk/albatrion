import { K_ARRAY } from '../../../../../structures/contract/utils/kinds/kindBits';

import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { projectArrayOutput } from '../../../../../structures/state/utils/readings/projectArrayOutput';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY } from '../../../constants/compileRefusal';

/**
 * Bind selected output options to this fixed declaration (MODEL 112, 140).
 * @param graph - The compiled template.
 * @param id - The field's local coordinate.
 * @param facets - Selected contributions in authored order.
 * @returns The option name if no list route can apply it.
 */
export function bindProjectionOptions(graph: Graph, id: number, facets: readonly ContributionInput[]): string | undefined {
  if (!facets.some(({ omitTrailingEmpty }) => omitTrailingEmpty === true)) return undefined;
  if ((graph.accept[id] & K_ARRAY) === 0) return REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY;
  (graph.trimmedOutputs ??= new Map()).set(id, projectArrayOutput);
  return undefined;
}
