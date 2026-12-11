import type { ContributionInput } from '../../types/engineContract/formInput';
import { contributionSources } from './sources/contributionSources';

/**
 * Read the authored identities of selected contributions, as the record's selected declaration identities: a
 * control or group element reads its author's identity.
 * @param selections - Contributions described by `describeBlueprint`, in total order
 * @returns One identity per contribution, in the same order
 * @throws Error when a contribution was not described by `describeBlueprint`
 */
export function readDeclarationIds(
  selections: readonly ContributionInput[],
): readonly number[] {
  return selections.map((selection) => {
    const source = contributionSources.get(selection);
    if (!source) throw new Error('A contribution was not described by describeBlueprint');
    return source.declaration.id;
  });
}
