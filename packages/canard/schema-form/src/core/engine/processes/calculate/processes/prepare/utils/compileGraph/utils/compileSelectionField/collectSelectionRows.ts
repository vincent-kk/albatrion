import { NODE_TYPE_UNION, NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { CompileUnit } from '../../../../types/compileUnit';
import type { ContributionInput, EdgeInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import { readSelectedType } from '../../../../../../structures/state/utils/selections/readSelectedType';
import {
  REFUSAL_NO_TYPE,
  REFUSAL_VIRTUAL_GROUP,
} from '../../../../constants/compileRefusal';
import { assertExpandable } from '../assertExpandable';
import { readContributionFeature } from '../readContributionFeature';
import { readKindBits } from '../readKindBits';
import { selectFacets } from '../selectFacets';
import { isFixedConjunction } from './isFixedConjunction';
import { readAddressKinds } from './readAddressKinds';
import { solveSelectedKinds } from '../solveSelectedKinds';
import { readOfferedKinds } from '../readOfferedKinds';

/** Group every reachable type's owners, allowing back edges only at reserved property shells. */
export function collectSelectionRows(
  unit: CompileUnit,
  edges: readonly EdgeInput[],
  parent: number,
  coordinates: Map<number, EdgeInput[]>,
  shells: readonly EdgeInput[] | undefined,
): string | undefined {
  const fixed = isFixedConjunction(edges);
  // Only a declaration that admits and declares nothing asks for them.
  let addressKinds: readonly Kind[] | undefined;
  for (const edge of edges) {
    if (edge.kind === NODE_TYPE_VIRTUAL) return REFUSAL_VIRTUAL_GROUP;
    if (!shells?.includes(edge)) assertExpandable(unit, parent, edge);
    const kinds: (readonly Kind[])[] = [];
    for (const contribution of edge.contributions) {
      const refusal = readContributionFeature(contribution);
      if (refusal) return refusal;
      if (fixed) continue;
      if (contribution.within) continue;
      if (contribution.kinds) kinds.push(contribution.kinds.names);
      const offered = contribution.alternatives && readOfferedKinds(contribution);
      if (offered) kinds.push(offered);
    }
    if (fixed) {
      const facets = selectFacets(edge.contributions);
      kinds.push(solveSelectedKinds(edge.contributions, facets, edge.shape.kinds).kinds);
    } else {
      if (needsStaticKinds(edge.contributions)) kinds.push(edge.shape.kinds);
      if (edge.contributions.some(({ admissionOnly }) => admissionOnly)) kinds.push(addressKinds ??= readAddressKinds(edges));
    }
    for (const names of kinds) {
      const bits = readKindBits(names);
      if (typeof bits === 'string' && !(names === addressKinds && bits === NODE_TYPE_UNION)) return bits;
      const type = readSelectedType(names);
      const candidates = coordinates.get(type) ?? [];
      if (!candidates.includes(edge)) candidates.push(edge);
      coordinates.set(type, candidates);
    }
  }
  return coordinates.size ? undefined : REFUSAL_NO_TYPE;
}

/** Static kinds can win when a declaration supplies no typed conjunction along its own gate path. */
function needsStaticKinds(contributions: readonly ContributionInput[]): boolean {
  return contributions.some((choice) => choice.role === DECLARATION_ROLE_DECLARATION &&
    !contributions.some((facet) => facet.kinds !== undefined && !facet.within && facet.declarationContext === DECLARATION_CONTEXT_CONJUNCTION &&
      !facet.admissionOnly && facet.gates.every((gate) => choice.gates.some((other) =>
        other.schemaPath === gate.schemaPath && other.negated === gate.negated))));
}

