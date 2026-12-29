import { rebaseRank } from '../../../../../../../../foundations/utils/ranks/rebaseRank';
import type {
  ContributionInput,
  EdgeInput,
  GraphInput,
} from '../../../../../../structures/contract/types/graphInput';

/**
 * Express a rank of a template at another place that uses it. Both places bring the same declarations to the root of the
 * template, each with the rank it has there, and everything below follows the one it extends.
 * @param readRank - Reads the rank of a declaration.
 * @param rank - A rank below the edge the template was compiled with.
 * @param compiled - That edge.
 * @param here - The declarations of the edge that has its place in the open form. The last one of an address counts.
 * @param isPlaced - Whether the rank is one of a declaration the holder states for the edge, and not below it.
 * @returns The rank below the edge that stands here.
 */
export function moveRank(
  readRank: GraphInput['readRank'],
  rank: readonly number[],
  compiled: EdgeInput,
  here: readonly ContributionInput[],
  isPlaced: boolean,
): readonly number[] {
  const ranksHere = new Map<string, readonly number[]>();
  for (const contribution of here)
    if (isStatedByHolder(contribution) === isPlaced)
      ranksHere.set(contribution.schemaPath, readRank(contribution));
  // A bare reference has the rank of its target, and what lies below follows the target.
  const shared = compiled.contributions.filter(
    (contribution) =>
      !contribution.isBareReference &&
      isStatedByHolder(contribution) === isPlaced &&
      ranksHere.has(contribution.schemaPath),
  );
  return rebaseRank(rank, {
    template: shared.map(readRank),
    place: shared.map(({ schemaPath }) => ranksHere.get(schemaPath)!),
  });
}

/** Tell a declaration the holder of a field states for it, whose rank is one of the holder. */
const isStatedByHolder = ({ host }: ContributionInput): boolean =>
  host.climbSteps > 0;
