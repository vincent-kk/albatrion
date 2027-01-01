import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { isNullOnlyType } from '../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { findKindSource } from '../../../../../../../structures/blueprint';
import type { ContributionInput, Kind } from '../../../../../structures/contract/types/graphInput';
import type { SolvedKinds } from '../../../types/fieldKinds';
import { readOfferedKinds } from './readOfferedKinds';
import { solveKinds } from './solveKinds';
import { listAlternativeTypes } from './solveSelectedKinds/listAlternativeTypes';
import { listTypeSources } from './solveSelectedKinds/listTypeSources';
import { isOnlyWithin } from './solveSelectedKinds/isOnlyWithin';
import type { OpenPlaces } from './solveSelectedKinds/readWithin';

/** The kinds of a field, and what decides its node. */
interface SelectedKinds extends SolvedKinds {
  /** What restricts the value, each with its kinds; empty of kinds where nothing does. */
  readonly sources: readonly ContributionInput[];
  /** The kinds that decide the node; those of the address where no declaration has any. */
  readonly nodeKinds: readonly Kind[];
  /** The declaration that has them. */
  readonly typedContribution: ContributionInput | undefined;
  /** The same one where it states or implies them itself, and not by its alternatives. */
  readonly statedContribution: ContributionInput | undefined;
  /** Whether it stands in for a type of null alone, which `findKindSource` finds. */
  readonly isBesideNull: boolean;
}

/**
 * Solve the kinds of a field from everything that restricts them: the types of the declarations that apply, and each `oneOf`
 * or `anyOf` a field states as one type. One declaration that states a type decides the node (`findKindSource`), else the alternatives, and
 * what a structure or literals imply only where no alternative tells a type. Null has no input, so the alternatives go before a type of null alone, and
 * so does every other declaration that takes null where null has no node of its own.
 * @param selections - The declarations that apply, in the order in which their types narrow the field.
 * @param facets - Those that give settings (`selectFacets`).
 * @param staticKinds - The kinds used when no declaration states any.
 * @param places - The open alternatives around the pieces by their open ways, where the ways to a piece differ in them.
 * @param hasNullNode - Whether a declaration that applies has a node of null alone, which then shows the null that it states.
 * @returns The kinds, the conflicting declaration if any, and what decides the node.
 */
export function solveSelectedKinds(
  selections: readonly ContributionInput[],
  facets: readonly ContributionInput[],
  staticKinds: readonly Kind[],
  places?: OpenPlaces,
  hasNullNode?: boolean,
): SelectedKinds {
  const written = listTypeSources(selections, facets, places);
  const alternatives = listAlternativeTypes(selections, places);
  const sources = alternatives.length > 0 ? [...written, ...alternatives] : written;
  const stated = findKindSource(written, ({ kinds }) => kinds && { names: kinds.names, isStated: kinds.explicit });
  const isDecided = stated?.kinds?.explicit && !isNullOnlyType(stated.kinds.names);
  const offering = isDecided
    ? undefined
    : selections.find((input) => !isOnlyWithin(input, places) && readOfferedKinds(input));
  const besideNull =
    !offering && !hasNullNode && isNullOnlyType(stated?.kinds?.names)
      ? selections.find(takesNullAmongOthers)
      : undefined;
  const deciding = offering ?? besideNull ?? stated;
  return {
    ...solveKinds(sources, staticKinds),
    sources,
    nodeKinds: (offering && readOfferedKinds(offering)) ?? deciding?.kinds?.names ?? staticKinds,
    typedContribution: deciding,
    statedContribution: besideNull ?? stated,
    isBesideNull: besideNull !== undefined,
  };
}

/** Tell whether a declaration takes null and another kind: it lists both, or only implies its kinds, which restrict no value. */
const takesNullAmongOthers = ({ kinds }: ContributionInput): boolean =>
  kinds !== undefined &&
  !isNullOnlyType(kinds.names) &&
  (!kinds.explicit || kinds.names.includes(SCHEMA_TYPE_NULL));
