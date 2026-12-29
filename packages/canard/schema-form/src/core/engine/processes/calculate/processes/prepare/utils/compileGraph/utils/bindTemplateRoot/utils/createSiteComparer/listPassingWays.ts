import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../../types/templatePlace';
import { comesBehind } from './comesBehind';

/**
 * List the ways that count instead of one way of a declaration while both are open: the later ones, or the earlier ones where
 * the declaration stands at its first way.
 * @param site - The declaration.
 * @param at - The way.
 * @param above - How the root declarations of the enclosing template stand to each other.
 */
export const listPassingWays = (
  { ways, standsFirst }: RootSite,
  at: RootWay,
  above: readonly OrderQuestion[],
): readonly RootWay[] =>
  ways.filter(
    (way) =>
      way !== at &&
      (standsFirst ? comesBehind(at, way, above) : comesBehind(way, at, above)),
  );
