import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../../structures/contract/types/graphInput';
import { listBareReferences } from '../../../../../../structures/contract/utils/declarations/listBareReferences';
import { splitRuns } from '../../../../../../structures/contract/utils/declarations/splitRuns';

/**
 * List the declarations at the root of a template that say something and that others follow.
 * @param edge - The edge that brings them.
 * @param candidates - All edges of the root at the place, also for an edge of the template.
 */
export function listRootHeads(
  edge: EdgeInput,
  candidates: readonly EdgeInput[],
): readonly ContributionInput[] {
  const bareAddresses = listBareReferences(candidates);
  return splitRuns(edge, bareAddresses)
    .map(([head]) => head)
    .filter(({ schemaPath }) => !bareAddresses.has(schemaPath));
}
