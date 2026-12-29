import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { ReadCompilation } from '../../../types/compileUnit';

/**
 * Read where a declaration stands in the coordinates of its template.
 * @param compilation - Reads the rank.
 * @param contribution - The declaration.
 */
export const readStanding = (
  { readRank }: Pick<ReadCompilation, 'readRank'>,
  contribution: ContributionInput,
): Standing => ({
  rank: readRank(contribution),
  depths: contribution.referencePriority?.referenceDepths ?? EMPTY_ARRAY,
});
