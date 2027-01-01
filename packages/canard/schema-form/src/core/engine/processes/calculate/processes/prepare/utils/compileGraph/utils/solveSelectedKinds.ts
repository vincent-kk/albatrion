import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';
import { DECLARATION_ROLE_OVERLAY } from '@/schema-form/core/engine/foundations/constants/declaration';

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
}

/**
 * Solve the kinds of a field from everything that restricts them: the types of the declarations that apply, and each `oneOf`
 * or `anyOf` a field states as one type. One declaration that states a type decides the node (`findKindSource`), else the alternatives, and
 * what a structure or literals imply only where no alternative tells a type. Null has no input, so the alternatives go before a type of null alone, and
 * before an overlay of it every other declaration that takes null.
 * @param selections - The declarations that apply, in the order in which their types narrow the field.
 * @param facets - Those that give settings (`selectFacets`).
 * @param staticKinds - The kinds used when no declaration states any.
 * @param places - The open alternatives around the pieces by their open ways, where the ways to a piece differ in them.
 * @returns The kinds, the conflicting declaration if any, and what decides the node.
 */
export function solveSelectedKinds(
  selections: readonly ContributionInput[],
  facets: readonly ContributionInput[],
  staticKinds: readonly Kind[],
  places?: OpenPlaces,
): SelectedKinds {
  const written = listTypeSources(selections, facets, places);
  const alternatives = listAlternativeTypes(selections, places);
  const sources = alternatives.length > 0 ? [...written, ...alternatives] : written;
  const stated = findKindSource(written, ({ kinds, role }) => kinds && { names: kinds.names, isStated: kinds.explicit, isOverlay: role === DECLARATION_ROLE_OVERLAY });
  const isDecided = stated?.kinds?.explicit && !isNullOnlyType(stated.kinds.names);
  const offering = isDecided
    ? undefined
    : selections.find((input) => !isOnlyWithin(input, places) && readOfferedKinds(input));
  const deciding =
    offering ??
    (stated?.role === DECLARATION_ROLE_OVERLAY && isNullOnlyType(stated.kinds?.names)
      ? selections.find(
          ({ kinds }) =>
            kinds &&
            !isNullOnlyType(kinds.names) &&
            (!kinds.explicit || kinds.names.includes(SCHEMA_TYPE_NULL)),
        )
      : undefined) ??
    stated;
  return {
    ...solveKinds(sources, staticKinds),
    sources,
    nodeKinds: (offering && readOfferedKinds(offering)) ?? deciding?.kinds?.names ?? staticKinds,
    typedContribution: deciding,
    statedContribution: stated,
  };
}
