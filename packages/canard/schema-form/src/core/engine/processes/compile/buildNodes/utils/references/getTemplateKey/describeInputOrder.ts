import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import { compareReferenceSettings } from '../../../../../../foundations/utils/selection/compareReferenceSettings';
import type { SchemaInput } from '../../../../types/analysis';
import { rankInputs } from './rankInputs';

/**
 * Describe how the inputs of one template stand to each other where that is not the order they are collected in: by rank of
 * declaration, by rank aligned within a reference, by precedence of single settings, which counts hops where the aligned
 * ranks tie, and by layout. A tie is told apart from an order, because a longer rank inside one input beats a shorter one
 * inside another only when the two inputs tie. Only the relation is described: ranks and hop counts grow with the depth of
 * the use, so a recursive definition would never meet its own key again.
 * @param inputs - The inputs in the order they are collected.
 * @returns The four numberings, or undefined when all of them are the order of collection.
 */
export function describeInputOrder(
  inputs: readonly SchemaInput[],
): readonly unknown[] | undefined {
  if (inputs.length < 2) return undefined;
  // A lift of a discriminator tag always stands beside the input before it, which the key tells already.
  const placed = inputs.filter(({ isAdmissionOnly }) => !isAdmissionOnly);
  const declared = rankInputs(placed, (left, right) =>
    compareNumberLists(left.order, right.order),
  );
  const aligned = rankInputs(placed, (left, right) =>
    compareNumberLists(readPriority(left).rank, readPriority(right).rank),
  );
  const settings = rankInputs(placed, (left, right) =>
    compareReferenceSettings(readPriority(left), readPriority(right)),
  );
  const layout =
    placed[0].layoutPlace === undefined
      ? 0
      : rankInputs(
          placed,
          (left, right) => left.layoutPlace! - right.layoutPlace!,
        );
  return declared || aligned || settings || layout
    ? [declared, aligned, settings, layout]
    : undefined;
}

/** Read the precedence of an input; outside a reference its rank of declaration decides. */
const readPriority = ({ referencePriority, order }: SchemaInput) =>
  referencePriority ?? { rank: order, referenceDepths: EMPTY_ARRAY };
