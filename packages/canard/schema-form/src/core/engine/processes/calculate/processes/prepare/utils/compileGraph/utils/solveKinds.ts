import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_NUMBER,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type {
  ContributionInput,
  Kind,
} from '../../../../../structures/contract/types/graphInput';
import type { SolvedKinds } from '../../../types/fieldKinds';

/**
 * Intersect authored kinds, retaining initial literal evidence. A structure supplies
 * fallback kinds only when no declaration states a type.
 * @param facets - The contributions whose types count, the one that decides the node first.
 * @param staticKinds - The shape's kinds, used when none of them states kinds.
 * @returns The kinds and the conflicting contribution, if any.
 */
export function solveKinds(
  facets: readonly ContributionInput[],
  staticKinds: readonly Kind[],
): SolvedKinds {
  let inferred: readonly Kind[] | undefined;
  let first: readonly Kind[] | undefined;
  let established: readonly Kind[] | undefined;
  for (const facet of facets) {
    if (facet.forbidding) return { kinds: staticKinds };
    const kinds = facet.kinds;
    if (kinds === undefined) continue;
    if (!kinds.explicit) {
      if (established || inferred) continue;
      inferred = kinds.names;
      if (
        inferred[0] === SCHEMA_TYPE_OBJECT ||
        inferred[0] === SCHEMA_TYPE_ARRAY
      )
        continue;
    }
    if (!established) {
      first = established = kinds.names;
      continue;
    }
    const met = intersectKinds(established, kinds.names);
    if (met.length === 0) {
      // A written type excluded the inferred null. Reporting the first kind must not restore it.
      const kinds = inferred && first === inferred && inferred.length > 1
        ? inferred.filter((kind) => kind !== SCHEMA_TYPE_NULL)
        : first!;
      return { kinds, conflict: facet };
    }
    established = met;
  }
  return { kinds: established ?? inferred ?? staticKinds };
}

function intersectKinds(left: readonly Kind[], right: readonly Kind[]): Kind[] {
  const met: Kind[] = [];
  for (const kind of left)
    if (right.includes(kind)) met.push(kind);
    else if (
      (kind === SCHEMA_TYPE_NUMBER && right.includes(SCHEMA_TYPE_INTEGER)) ||
      (kind === SCHEMA_TYPE_INTEGER && right.includes(SCHEMA_TYPE_NUMBER))
    )
      met.push(SCHEMA_TYPE_INTEGER);
  return met;
}
