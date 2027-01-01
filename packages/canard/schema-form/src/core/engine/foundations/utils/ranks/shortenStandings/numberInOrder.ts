/**
 * Number lists by their order, from 0 on, with one number for those that compare as equal.
 * @param lists - The lists.
 * @param compare - Compares two of them.
 * @returns The number of each one.
 */
export function numberInOrder(
  lists: readonly (readonly number[])[],
  compare: (left: readonly number[], right: readonly number[]) => number,
): readonly number[] {
  const order = lists
    .map((_, index) => index)
    .sort((left, right) => compare(lists[left], lists[right]));
  const numbers: number[] = [];
  let number = 0;
  order.forEach((index, at) => {
    if (at > 0 && compare(lists[order[at - 1]], lists[index]) !== 0) number++;
    numbers[index] = number;
  });
  return numbers;
}
