import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../../structures/contract/types/graphInput';
import { splitRuns } from '../../../../../../structures/contract/utils/declarations/splitRuns';

/**
 * List the declarations at the root of a template that say something and that others follow.
 * @param edge - The edge that brings them.
 */
export function listRootHeads(
  edge: EdgeInput,
): readonly ContributionInput[] {
  return splitRuns(edge)
    .map(([head]) => head)
    .filter(({ isBareReference }) => !isBareReference);
}
