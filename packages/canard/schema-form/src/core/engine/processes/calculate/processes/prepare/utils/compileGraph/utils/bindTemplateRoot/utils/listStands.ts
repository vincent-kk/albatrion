import { compareSettings } from '../../../../../../../structures/graph/utils/relations/compareSettings';
import type {
  RootSite,
  RootWay,
  TemplateOrder,
} from '../../../../../types/templatePlace';
import { relateWays } from './relateWays';

/**
 * List the ways at which a declaration can stand. A way never counts while another one applies whenever it does and comes
 * behind it at every place, or before it where the declaration stands at its first way.
 * @param site - The declaration with every way to it.
 * @param above - The order of the root declarations of the enclosing template.
 * @returns At least one way, by how their settings replace each other where the enclosing template was compiled. Each way is
 *   compared with those that still count, so ways under few conditions cost few comparisons each.
 */
export function listStands(
  { ways, standsFirst }: Omit<RootSite, 'stands'>,
  above: TemplateOrder | undefined,
): readonly RootWay[] {
  const passes = (one: RootWay, other: RootWay) =>
    one.conditionNames.every((name) => other.conditionNames.includes(name)) &&
    (standsFirst
      ? comesBehind(other, one, above)
      : comesBehind(one, other, above));
  let stands: RootWay[] = [];
  for (const way of ways)
    if (!stands.some((stand) => passes(stand, way)))
      stands = [...stands.filter((stand) => !passes(way, stand)), way];
  stands.sort((left, right) => compareCompiled(left, right, above));
  if (!standsFirst || stands.length === 1) return stands;
  // The one behind all others is never the first of two.
  return stands.filter((way) =>
    stands.some((other) => other !== way && !comesBehind(way, other, above)),
  );
}

/** Tell whether one way comes behind another one at every place of the enclosing template. */
function comesBehind(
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
  return isSettled && compareCompiled(one, other, above) > 0;
}

/** Compare which of two ways comes last where the enclosing template was compiled. */
const compareCompiled = (
  one: RootWay,
  other: RootWay,
  above: TemplateOrder | undefined,
): number =>
  compareSettings(relateWays(one, other, above)) ||
  one.standing.position - other.standing.position;
