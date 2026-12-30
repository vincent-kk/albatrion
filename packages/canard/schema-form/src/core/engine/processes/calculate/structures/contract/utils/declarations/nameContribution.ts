import type { ContributionInput } from '../../types/graphInput';

/**
 * Name what tells a contribution from the others of its edge, at every place that brings it: the authored address and what the way
 * to it decides beside its conditions and its rank. An address has one contribution for each name, however many ways lead there.
 * @param contribution - The contribution.
 */
export const nameContribution = ({
  schemaPath,
  role,
  declarationContext,
  scope,
  isShapePart,
  inFragment,
  admissionOnly,
  isUnstatedTag,
  host,
}: ContributionInput): string =>
  JSON.stringify([
    schemaPath,
    role,
    declarationContext,
    scope,
    isShapePart === true,
    inFragment,
    admissionOnly,
    isUnstatedTag === true,
    host.climbSteps,
    host.group,
  ]);
