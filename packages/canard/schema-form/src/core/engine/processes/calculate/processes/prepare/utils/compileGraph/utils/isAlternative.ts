import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Tell what a branch of an `oneOf` or `anyOf` brings when nothing chooses the branch. It gives settings only while it is the
 * sole declaration of its address (`selectFacets`), so how many declarations there are counts.
 * @param contribution - A declaration of an address.
 */
export const isAlternative = ({
  admissionOnly,
  declarationContext,
}: ContributionInput): boolean =>
  !admissionOnly && declarationContext !== DECLARATION_CONTEXT_CONJUNCTION;
