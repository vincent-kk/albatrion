import { NODE_TYPE_UNION, NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { CompileUnit } from '../../../../types/compileUnit';
import type { EdgeInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import { readSelectedType } from '../../../../../../structures/state/utils/selections/readSelectedType';
import {
  REFUSAL_NO_TYPE,
  REFUSAL_VIRTUAL_GROUP,
} from '../../../../constants/compileRefusal';
import { assertExpandable } from '../assertExpandable';
import { readContributionFeature } from '../readContributionFeature';
import { readKindBits } from '../readKindBits';
import { selectFacets } from '../selectFacets';
import { cutToContainer } from '../../../../../../../../foundations/utils/nodeIdentity/cutToContainer';
import { needsStaticKinds } from './collectSelectionRows/needsStaticKinds';
import { isFixedConjunction } from './isFixedConjunction';
import { readAddressKinds } from './readAddressKinds';
import { solveSelectedKinds } from '../solveSelectedKinds';
import { readOfferedKinds } from '../readOfferedKinds';
import { isOnlyWithin } from '../solveSelectedKinds/isOnlyWithin';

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
      if (isOnlyWithin(contribution)) continue;
      if (contribution.kinds) kinds.push(contribution.kinds.names);
      const offered = contribution.alternatives && readOfferedKinds(contribution);
      if (offered) kinds.push(cutToNode(offered, edge.shape.kinds));
    }
    if (fixed) {
      const facets = selectFacets(edge.contributions);
      kinds.push(solveSelectedKinds(edge.contributions, facets, edge.shape.kinds).kinds);
    } else {
      if (needsStaticKinds(edge.contributions, unit.answersBehind)) kinds.push(edge.shape.kinds);
      if (edge.contributions.some(({ admissionOnly }) => admissionOnly)) kinds.push(addressKinds ??= readAddressKinds(edges));
    }
    // Rows or names that a type hides ask for the node of their container, though no declaration has its kind.
    if (!fixed && holdsChildren(edge)) kinds.push(edge.shape.kinds);
    for (const given of kinds) {
      const names = cutToContainer(given, edge.shape.kinds);
      if (names.length === 0) continue;
      const bits = readKindBits(names);
      if (typeof bits === 'string' && !(given === addressKinds && bits === NODE_TYPE_UNION)) return bits;
      const type = readSelectedType(names);
      const candidates = coordinates.get(type) ?? [];
      if (!candidates.includes(edge)) candidates.push(edge);
      coordinates.set(type, candidates);
    }
  }
  return coordinates.size ? undefined : REFUSAL_NO_TYPE;
}

/** Cut the kinds of open alternatives to those of one node, where they mix a container with others: each has a node of its own. */
const cutToNode = (kinds: readonly Kind[], nodeKinds: readonly Kind[]): readonly Kind[] => {
  const isMixed =
    kinds.filter((kind) => kind !== SCHEMA_TYPE_NULL).length > 1 &&
    (kinds.includes(SCHEMA_TYPE_OBJECT) || kinds.includes(SCHEMA_TYPE_ARRAY));
  return isMixed ? kinds.filter((kind) => nodeKinds.includes(kind)) : kinds;
};

/** Tell whether a declaration writes the children that a node of this kind has. */
const holdsChildren = ({ shape, contributions }: EdgeInput): boolean =>
  contributions.some(
    ({ children }) =>
      children !== undefined &&
      ((children.hasNames && shape.kinds.includes(SCHEMA_TYPE_OBJECT)) ||
        (children.hasRows && shape.kinds.includes(SCHEMA_TYPE_ARRAY))),
  );
