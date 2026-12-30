import { ALTERNATIVE_RANKS } from '../../../../../../../../foundations/constants/alternativeRanks';
import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';

/**
 * Create what tells the declarations of a field that a value need not suit: every way to one leads through a branch of `oneOf` or
 * `anyOf` that no condition chooses, so that another branch can take the value.
 * @param declarations - The declarations of the field.
 */
export function createOptionReader(
  declarations: readonly ContributionInput[],
): (declaration: ContributionInput) => boolean {
  const byId = new Map(declarations.map((each) => [each.id, each]));
  const known = new Map<number, boolean>();
  const isOptional = ({ id, ways }: ContributionInput): boolean => {
    const answer =
      known.get(id) ??
      (ways.length > 0 &&
        ways.every(({ parentId, place, gates }) => {
          const parent = byId.get(parentId);
          const isBranch = ALTERNATIVE_RANKS.includes(place?.[0] ?? 0);
          return (
            (isBranch && gates.length === 0) ||
            (parent !== undefined && isOptional(parent))
          );
        }));
    known.set(id, answer);
    return answer;
  };
  return isOptional;
}
