import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Standing } from '../../../../../../foundations/utils/ranks/standing';
import type { ContributionInput, GraphInput } from '../../types/graphInput';

/**
 * Read where a declaration stands in the coordinates of its template.
 * @param ranks - Reads the rank.
 * @param contribution - The declaration.
 */
export const readStanding = (
  { readRank }: Pick<GraphInput, 'readRank'>,
  contribution: ContributionInput,
): Standing => ({
  rank: readRank(contribution),
  depths: contribution.referencePriority?.referenceDepths ?? EMPTY_ARRAY,
});
