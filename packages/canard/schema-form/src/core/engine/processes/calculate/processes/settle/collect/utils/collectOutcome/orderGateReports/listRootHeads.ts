import type {
  ContributionInput,
  EdgeInput,
  GraphInput,
} from '../../../../../../structures/contract/types/graphInput';
import { listBareReferences } from '../../../../../../structures/contract/utils/declarations/listBareReferences';
import { splitRuns } from '../../../../../../structures/contract/utils/declarations/splitRuns';

/**
 * List the declarations at the root of a template that say something and that others follow.
 * @param ranks - Reads the rank of a declaration.
 * @param edge - The edge that brings them.
 * @param candidates - All edges of the root.
 */
export function listRootHeads(
  ranks: Pick<GraphInput, 'readRank'>,
  edge: EdgeInput,
  candidates: readonly EdgeInput[],
): readonly ContributionInput[] {
  const bareAddresses = listBareReferences(candidates);
  return splitRuns(edge, bareAddresses, ranks)
    .map(([head]) => head)
    .filter(({ schemaPath }) => !bareAddresses.has(schemaPath));
}
