import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  SCHEMA_TYPE_ARRAY,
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
import { listNodeKinds } from '../../../../../../structures/contract/utils/kinds/listNodeKinds';
import { readKindBits } from '../readKindBits';
import { selectFacets } from '../selectFacets';
import { cutToNode } from '../../../../../../../../foundations/utils/nodeIdentity/cutToNode';
import { isNullOnlyType } from '../../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { needsStaticKinds } from './collectSelectionRows/needsStaticKinds';
import { isFixedConjunction } from './isFixedConjunction';
import { readAddressKinds } from './readAddressKinds';
import { solveSelectedKinds } from '../solveSelectedKinds';
import { readOfferedKinds } from '../readOfferedKinds';
import { isOnlyWithin } from '../solveSelectedKinds/isOnlyWithin';

/**
 * Group every reachable type's owners, allowing back edges only at reserved property shells. A fixed terminal has one place for all the
 * kinds of a node, because no value divides it.
 */
export function collectSelectionRows(
  unit: CompileUnit,
  edges: readonly EdgeInput[],
  parent: number,
  coordinates: Map<number, EdgeInput[]>,
  shells: readonly EdgeInput[] | undefined,
  isTerminal: boolean,
): string | undefined {
  const isFixed = isFixedConjunction(edges);
  // Only a declaration that admits and declares nothing asks for them.
  let addressKinds: readonly Kind[] | undefined;
  for (const edge of edges) {
    if (edge.kind === NODE_TYPE_VIRTUAL) return REFUSAL_VIRTUAL_GROUP;
    if (!shells?.includes(edge)) assertExpandable(unit, parent, edge);
    const kinds: (readonly Kind[])[] = [];
    for (const contribution of edge.contributions) {
      const refusal = readContributionFeature(contribution, isTerminal);
      if (refusal) return refusal;
      if (isFixed) continue;
      if (isOnlyWithin(contribution)) continue;
      if (contribution.kinds) kinds.push(contribution.kinds.names);
      const offered = contribution.alternatives && readOfferedKinds(contribution);
      if (offered) kinds.push(offered);
    }
    if (isFixed) {
      const facets = selectFacets(edge.contributions);
      kinds.push(solveSelectedKinds(edge.contributions, facets, edge.shape.kinds).kinds);
    } else {
      if (needsStaticKinds(edge.contributions, unit.answersBehind)) kinds.push(edge.shape.staticKinds ?? edge.shape.kinds);
      if (edge.contributions.some(({ admissionOnly }) => admissionOnly)) kinds.push(addressKinds ??= readAddressKinds(edges));
    }
    // Rows or names that a type hides ask for the node of their container, though no declaration has its kind.
    const places = isTerminal ? [edge.shape.kinds] : listNodeKinds(edge.shape.kinds);
    if ((!isFixed || places.length > 1) && holdsChildren(edge)) kinds.push(edge.shape.kinds);
    const asked = kinds.flatMap((given) => places.map((place) => cutToNode(given, place)));
    // Null belongs to every place, so null alone asks for one only in a node of its own and where nothing else asks for one.
    const hasOther =
      !isNullOnlyType(edge.shape.kinds) &&
      (places.length > 1 || asked.some((names) => names.length > 0 && !isNullOnlyType(names)));
    for (const names of asked) {
      if (names.length === 0 || (hasOther && isNullOnlyType(names))) continue;
      const bits = readKindBits(names);
      if (typeof bits === 'string') return bits;
      const type = readSelectedType(names);
      const candidates = coordinates.get(type) ?? [];
      if (!candidates.includes(edge)) candidates.push(edge);
      coordinates.set(type, candidates);
    }
  }
  return coordinates.size ? undefined : REFUSAL_NO_TYPE;
}

/** Tell whether a declaration writes the children that a node of this kind has. */
const holdsChildren = ({ shape, contributions }: EdgeInput): boolean =>
  contributions.some(
    ({ children }) =>
      children !== undefined &&
      ((children.hasNames && shape.kinds.includes(SCHEMA_TYPE_OBJECT)) ||
        (children.hasRows && shape.kinds.includes(SCHEMA_TYPE_ARRAY))),
  );
