import { compareSettings } from '../../../../../../../structures/graph/utils/ranks/compareSettings';
import type {
  RootWay,
  TemplateOrder,
} from '../../../../../types/templatePlace';

/**
 * Tell whether one way comes behind another one at every place of the enclosing template, by how settings replace each other.
 * @param one - The way.
 * @param other - The other one.
 * @param above - The order of the root declarations of the enclosing template.
 */
export function comesBehind(
  one: RootWay,
  other: RootWay,
  above: TemplateOrder | undefined,
): boolean {
  const [{ root }, { root: against }] = [one.standing, other.standing];
  const isSettled =
    !above ||
    root === against ||
    above.groups[root] !== above.groups[against] ||
    (above.isFixed[root] && above.isFixed[against]);
  return isSettled && compareCompiled(one, other) > 0;
}

/** Compare which of two ways comes last where the enclosing template was compiled. */
export const compareCompiled = (one: RootWay, other: RootWay): number =>
  compareSettings(one.placed, other.placed) ||
  one.standing.position - other.standing.position;
