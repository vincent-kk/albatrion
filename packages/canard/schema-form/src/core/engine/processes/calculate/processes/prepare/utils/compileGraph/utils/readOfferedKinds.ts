import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { intersectAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type {
  ContributionInput,
  Kind,
} from '../../../../../structures/contract/types/graphInput';
import {
  type TypesByAlternative,
  resolveGroup,
} from './solveSelectedKinds/resolveGroup';

/**
 * Read the kinds that a declaration without a type gives its node with open alternatives. No condition inside them changes the
 * node, so what one narrows is not asked for.
 * @returns The kinds, or undefined when the alternatives take any value or have nothing in common.
 */
export function readOfferedKinds({
  alternatives = EMPTY_ARRAY,
}: ContributionInput): readonly Kind[] | undefined {
  const known: TypesByAlternative = new Map();
  const names = alternatives
    .map((group) => resolveGroup(group, EMPTY_ARRAY, undefined, known))
    .reduce(intersectAllowedTypes, undefined);
  return names?.length ? names : undefined;
}
