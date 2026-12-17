import {
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NUMBER,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { SolvedKinds } from '../../../types/fieldKinds';
import type { ContributionInput, Kind } from '../../../../../structures/contract/types/graphInput';

/**
 * Solve a field's kinds by the type equation over its contract facets (`GraphInput`): walk the facets in order; a
 * contribution with kinds narrows the established list by intersection, an inferred list is skipped once a list is
 * established, `number` and `integer` meet in `integer`; an empty result is a conflict. Without any typed facet the
 * kinds are the shape's static kinds.
 * @param facets - Facet contributions in total order.
 * @param staticKinds - The shape's kinds, used when no facet states kinds.
 * @returns The kinds and the conflicting contribution, if any.
 */
export function solveKinds(facets: readonly ContributionInput[], staticKinds: readonly Kind[]): SolvedKinds {
  let established: readonly Kind[] | undefined;
  for (const facet of facets) {
    if (facet.forbidding) return { kinds: staticKinds };
    const kinds = facet.kinds;
    if (kinds === undefined) continue;
    if (established === undefined) { established = kinds.names; continue; }
    if (!kinds.explicit) continue;
    const met = intersectKinds(established, kinds.names);
    if (met.length === 0) return { kinds: facets.find((typed) => typed.kinds !== undefined)!.kinds!.names, conflict: facet };
    established = met;
  }
  return { kinds: established ?? staticKinds };
}

function intersectKinds(left: readonly Kind[], right: readonly Kind[]): Kind[] {
  const met: Kind[] = [];
  for (const kind of left)
    if (right.includes(kind)) met.push(kind);
    else if (kind === SCHEMA_TYPE_NUMBER && right.includes(SCHEMA_TYPE_INTEGER) || kind === SCHEMA_TYPE_INTEGER && right.includes(SCHEMA_TYPE_NUMBER)) met.push(SCHEMA_TYPE_INTEGER);
  return met;
}
