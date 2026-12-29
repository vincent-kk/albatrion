import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Collect the names an object requires of its children, in the order they are first stated.
 * @param facets - The contributions that apply to the object.
 * @returns Each name once.
 */
export function readRequiredNames(
  facets: readonly ContributionInput[],
): readonly string[] {
  return [...new Set(facets.flatMap(({ required }) => required ?? []))];
}
