import type { SchemaInput } from '../../../../types/analysis';

/**
 * Number the inputs by a comparison, one number for all that tie.
 * @param inputs - The inputs of one template in the order they are collected.
 * @param compare - A comparison that orders any two of them.
 * @returns The number of each input from 0, or 0 when every input goes before the next one already.
 */
export function rankInputs(
  inputs: readonly SchemaInput[],
  compare: (left: SchemaInput, right: SchemaInput) => number,
): readonly number[] | 0 {
  if (
    inputs.every(
      (input, index) => !index || compare(inputs[index - 1], input) < 0,
    )
  )
    return 0;
  const sorted = inputs.map((_, index) => index);
  sorted.sort((left, right) => compare(inputs[left], inputs[right]));
  const ranks = new Array<number>(inputs.length);
  let rank = 0;
  for (let place = 0; place < sorted.length; place++) {
    if (place && compare(inputs[sorted[place - 1]], inputs[sorted[place]]))
      rank++;
    ranks[sorted[place]] = rank;
  }
  return ranks;
}
