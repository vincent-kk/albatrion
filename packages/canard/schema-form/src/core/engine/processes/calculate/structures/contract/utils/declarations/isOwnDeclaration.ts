import type { ContributionInput } from '../../types/contributionInput';

/**
 * Tell a declaration of the field from what another field addresses to it (`controls.fields`) and from the element of a group. Those give
 * settings and never the field itself.
 */
export const isOwnDeclaration = ({
  host,
}: Pick<ContributionInput, 'host'>): boolean =>
  host.climbSteps === 0 && host.group === undefined;
