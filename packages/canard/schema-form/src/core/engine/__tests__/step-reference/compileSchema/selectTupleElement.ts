import type { Expression } from '../types';

/**
 * Read one member's value from a formula that yields the tuple of a virtual group.
 * @param expression - The group's compiled `derived`, read from the group's address.
 * @param element - The member's position and the group's member count.
 * @returns A formula whose result is element `index`; a result that is not an array of `length` entries throws, so it fails like a throwing formula.
 */
export function selectTupleElement(
  expression: Expression,
  { index, length }: { index: number; length: number },
): Expression {
  return {
    ...expression,
    run: (inputs, evaluate) => {
      const tuple = expression.run(inputs, evaluate);
      if (!Array.isArray(tuple) || tuple.length !== length)
        throw new TypeError(
          `A virtual group derived returned ${JSON.stringify(tuple)}, not an array of ${length} entries`,
        );
      return tuple[index];
    },
  };
}
