import type {
  ContributionInput,
  EdgeInput,
  Kind,
} from '../../../../../structures/contract/types/graphInput';
import { intersectKinds } from './intersectKinds';

/** The solved kinds of a field and the type conflict. */
export interface SolvedKinds {
  /** The field's kinds. */
  readonly kinds: readonly Kind[];
  /** True when the selected explicit kinds share nothing. */
  readonly hasTypeConflict: boolean;
  /** The facet that first emptied the intersection. */
  readonly conflict?: ContributionInput;
  /** The first facet that states kinds. */
  readonly firstTyped?: ContributionInput;
}

/**
 * The type equation. Walk the facets in order: a forbidding facet ends the walk with the static kinds and no
 * conflict; a facet with kinds narrows the established list by intersection, except that an inferred list is
 * skipped once a list is established; an empty result is a conflict, and its first facet is `conflict`. With a
 * conflict the kinds are the first typed facet's; with no typed facet they are the union of the candidates'
 * static kinds.
 * @param facets - The schema facets in total order
 * @param candidates - Every candidate edge at the address
 * @returns The solved kinds
 */
export function solveKinds(facets: readonly ContributionInput[], candidates: readonly EdgeInput[]): SolvedKinds {
  const staticKinds = candidates.reduce<Kind[]>((union, { shape }) => [...union, ...shape.kinds.filter((kind) => !union.includes(kind))], []);
  const firstTyped = facets.find(({ kinds }) => kinds !== undefined);
  let established: readonly Kind[] | undefined;
  let conflict: ContributionInput | undefined;
  for (const facet of facets) {
    if (facet.forbidding) return { kinds: staticKinds, hasTypeConflict: false, firstTyped };
    if (!facet.kinds || (established !== undefined && !facet.kinds.explicit)) continue;
    established = established === undefined ? facet.kinds.names : intersectKinds(established, facet.kinds.names);
    if (established.length === 0) conflict ??= facet;
  }
  if (conflict && firstTyped?.kinds) return { kinds: firstTyped.kinds.names, hasTypeConflict: true, conflict, firstTyped };
  return { kinds: established ?? staticKinds, hasTypeConflict: false, firstTyped };
}
