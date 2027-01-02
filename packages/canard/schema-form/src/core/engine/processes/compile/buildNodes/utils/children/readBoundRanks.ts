import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { BoundRanks } from '../../../../../foundations/utils/ranks/boundRanks';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../types/analysis';

/**
 * Say what the ranks of a template become at a place that binds it.
 * @param context - Construction state that keeps the inputs every template was built from.
 * @param templates - The templates the place got for its inputs.
 * @param inputs - The inputs of the place.
 * @returns Undefined where the template carries the ranks of the place already, as at the place it was built at.
 */
export function readBoundRanks(
  context: AnalysisContext,
  templates: readonly MutableNode[],
  inputs: readonly SchemaInput[],
): BoundRanks | undefined {
  const known = context.templateInputs.get(templates);
  if (
    !known ||
    known === inputs ||
    inputs.every(({ order }, index) => order === known[index].order)
  )
    return undefined;
  const isFollowed = inputs.some(({ referencePriority }) => referencePriority);
  return {
    template: known.map(readRank),
    place: inputs.map(readRank),
    ...(isFollowed && {
      depths: { template: known.map(readDepths), place: inputs.map(readDepths) },
    }),
  };
}

/** Read the rank of an input. */
const readRank = ({ order }: SchemaInput): readonly number[] => order;

/** Read how many references lead to an input at each level; none where no reference does. */
const readDepths = ({ referencePriority }: SchemaInput): readonly number[] =>
  referencePriority?.referenceDepths ?? EMPTY_ARRAY;
