import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../../types/templatePlace';
import { comesBehind } from './comesBehind';

/**
 * Tell whether a declaration never stands at a way while some conditions hold, because another way of it is open then too and
 * counts instead: a later one, or an earlier one where the declaration stands at its first way.
 * @param site - The declaration.
 * @param at - The way.
 * @param open - The names of the conditions that hold.
 * @param above - How the root declarations of the enclosing template stand to each other.
 */
export const isPassed = (
  { ways, standsFirst }: RootSite,
  at: RootWay,
  open: ReadonlySet<string>,
  above: readonly OrderQuestion[],
): boolean =>
  ways.some(
    (way) =>
      way !== at &&
      way.conditionNames.every((name) => open.has(name)) &&
      (standsFirst ? comesBehind(at, way, above) : comesBehind(way, at, above)),
  );
