import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import {
  type BranchWay,
  judgePlace,
} from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';

/**
 * Create the reader of whether a branch that a leaf leaves to the validator ever lets anything in it give children
 * (`ContributionInput.readGiving`). One that does under conditions belongs to the node of the container as well, and is asked for
 * them there: here its conditions are told from outside the template and cannot be bound.
 * @param scope - The build's caches.
 * @param branch - What the ways to the branch mean (`PropertyDeclaration.branch`).
 * @returns Undefined for what is no open alternative.
 */
export function createBarReader(
  { blueprint: { gateWays } }: Pick<BuildScope, 'blueprint'>,
  branch: readonly BranchWay[],
): ContributionInput['readGiving'] {
  const opens = branch.find((way) => way.opens)?.opens;
  return (
    opens && ((kind) => judgePlace(gateWays, opens, kind) && EMPTY_ARRAY)
  );
}
