import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { intersectAllowedTypes } from '../../../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { unionAllowedTypes } from '../../../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { AlternativeGroup, OpenAlternative } from '../../../../../../../../structures/blueprint';
import type { ContributionInput, Kind } from '../../../../../../structures/contract/types/graphInput';
import { type OpenPlaces, readWithin } from './readWithin';

/**
 * Unite the types of the open branches of one `oneOf` or `anyOf`, each resolved first with what applies inside it.
 * @param group - The branches.
 * @param chosen - The declarations that apply; those inside a branch narrow it.
 * @param places - The alternatives around the declarations by their open ways.
 * @returns The types, or undefined when a branch takes any value.
 */
export function resolveGroup(
  group: AlternativeGroup,
  chosen: readonly ContributionInput[],
  places?: OpenPlaces,
): readonly Kind[] | undefined {
  const types = group.map((alternative) => resolveAlternative(alternative, chosen, places));
  return types.every((one) => one !== undefined) ? unionAllowedTypes(types) : undefined;
}

function resolveAlternative(
  alternative: OpenAlternative,
  chosen: readonly ContributionInput[],
  places?: OpenPlaces,
): readonly Kind[] | undefined {
  const pieces = chosen.filter((input) => readWithin(input, places)?.includes(alternative));
  const groups = [alternative.groups, ...pieces.map(({ alternatives = EMPTY_ARRAY }) => alternatives)].flat();
  return [
    alternative.types,
    ...pieces.map(({ kinds }) => (kinds?.explicit ? kinds.names : undefined)),
    ...groups.map((group) => resolveGroup(group, chosen, places)),
  ].reduce(intersectAllowedTypes);
}
