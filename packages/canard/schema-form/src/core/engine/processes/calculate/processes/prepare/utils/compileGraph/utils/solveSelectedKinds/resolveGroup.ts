import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { intersectAllowedTypes } from '../../../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { unionAllowedTypes } from '../../../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { AlternativeGroup, OpenAlternative } from '../../../../../../../../structures/blueprint';
import type { ContributionInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import { type OpenPlaces, readWithin } from './readWithin';

/** The types of the alternatives met in one calculation; undefined for one that takes any value. */
export type TypesByAlternative = Map<OpenAlternative, readonly Kind[] | undefined>;

/**
 * Unite the types of the open branches of one `oneOf` or `anyOf`, each resolved first with what applies inside it.
 * @param group - The branches.
 * @param chosen - The declarations that apply; those inside a branch narrow it.
 * @param places - The alternatives around the declarations by their open ways.
 * @param known - The alternatives resolved with the same declarations and places. Gains new ones: several groups can hold one.
 * @returns The types, or undefined when a branch takes any value.
 */
export function resolveGroup(
  group: AlternativeGroup,
  chosen: readonly ContributionInput[],
  places?: OpenPlaces,
  known: TypesByAlternative = new Map(),
): readonly Kind[] | undefined {
  const types = group.map((alternative) => {
    if (!known.has(alternative))
      known.set(alternative, resolveAlternative(alternative, chosen, places, known));
    return known.get(alternative);
  });
  return types.every((one) => one !== undefined) ? unionAllowedTypes(types) : undefined;
}

/** Find the types that one alternative allows with everything that applies inside it; undefined where nothing states any. */
function resolveAlternative(
  alternative: OpenAlternative,
  chosen: readonly ContributionInput[],
  places: OpenPlaces | undefined,
  known: TypesByAlternative,
): readonly Kind[] | undefined {
  const pieces = chosen.filter((input) => readWithin(input, places)?.includes(alternative));
  const groups = [alternative.groups, ...pieces.map(({ alternatives = EMPTY_ARRAY }) => alternatives)].flat();
  return [
    alternative.types,
    ...pieces.map(({ kinds }) => (kinds?.explicit ? kinds.names : undefined)),
    ...groups.map((group) => resolveGroup(group, chosen, places, known)),
  ].reduce(intersectAllowedTypes);
}
