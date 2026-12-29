import type { SupplierFacts } from '../../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/** Read what decides whether a contribution supplies settings, in the terms every declaration is judged by. */
export const readSupplierFacts = ({
  role,
  declarationContext: context,
  scope,
  isShapePart,
  admissionOnly: isAdmissionOnly,
}: ContributionInput): SupplierFacts => ({
  role,
  context,
  scope,
  isShapePart,
  isAdmissionOnly,
});
