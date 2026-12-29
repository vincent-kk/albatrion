import type {
  OrderQuestion,
  RootWay,
} from '../../../../../types/templatePlace';

/**
 * Tell whether the place of the enclosing template decides which of two ways comes last.
 * @param above - The declarations of the enclosing template whose order its own place decides.
 * @param one - A way to the root of a template.
 * @param other - Another way.
 */
export const isUndecided = (
  above: readonly OrderQuestion[],
  one: RootWay,
  other: RootWay,
): boolean =>
  above.some(
    ({ left, right }) =>
      (left === one.root && right === other.root) ||
      (left === other.root && right === one.root),
  );
