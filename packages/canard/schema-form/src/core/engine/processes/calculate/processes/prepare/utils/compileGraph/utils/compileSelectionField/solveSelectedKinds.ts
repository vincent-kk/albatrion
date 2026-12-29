import type { ContributionInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import type { SolvedKinds } from '../../../../types/fieldKinds';
import { solveKinds } from '../solveKinds';
import { listOfferedTypes } from './solveSelectedKinds/listOfferedTypes';
import { listTypeSources } from './solveSelectedKinds/listTypeSources';

/** The kinds of a field, and what decides its node. */
interface SelectedKinds extends SolvedKinds {
  /** The kinds that decide the node; those of the address where no declaration has any. */
  readonly nodeKinds: readonly Kind[];
  /** The declaration that has them. */
  readonly typed: ContributionInput | undefined;
}

/**
 * Solve the kinds of a field from every declaration that restricts them. What a shape offers with its own alternatives counts
 * as one type, and decides the node only where no declaration writes one.
 * @param selections - The declarations that apply, in total order.
 * @param facets - Those that give settings (`selectFacets`).
 * @param staticKinds - The kinds used when no declaration states any.
 * @returns The kinds, the conflicting declaration if any, and what decides the node.
 */
export function solveSelectedKinds(
  selections: readonly ContributionInput[],
  facets: readonly ContributionInput[],
  staticKinds: readonly Kind[],
): SelectedKinds {
  const sources = [...listTypeSources(selections, facets), ...listOfferedTypes(selections)];
  const typed = sources.find(({ kinds }) => kinds !== undefined);
  return {
    ...solveKinds(sources, staticKinds),
    nodeKinds: typed?.kinds?.names ?? staticKinds,
    typed: typed && selections.find(({ authored }) => authored === typed.authored),
  };
}
