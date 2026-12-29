import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';

/** Tell whether every way to a piece lies in an open alternative, so that its type narrows that one and not the field. */
export const isOnlyWithin = ({ within }: ContributionInput): boolean =>
  within !== undefined && !within.includes(undefined);
