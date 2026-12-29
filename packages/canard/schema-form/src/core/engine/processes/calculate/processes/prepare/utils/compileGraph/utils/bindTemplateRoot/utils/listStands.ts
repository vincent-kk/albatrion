import type {
  RootSite,
  RootWay,
  TemplateOrder,
} from '../../../../../types/templatePlace';
import { comesBehind, compareCompiled } from './comesBehind';

/**
 * List the ways at which a declaration can stand. A way never counts while another one applies whenever it does and comes
 * behind it at every place, or before it where the declaration stands at its first way.
 * @param site - The declaration with every way to it.
 * @param above - The order of the root declarations of the enclosing template.
 * @returns At least one way, by how their settings replace each other where the enclosing template was compiled. Each way is
 *   compared with those that still count, so ways under few conditions cost few comparisons each.
 */
export function listStands(
  { ways, standsFirst }: Pick<RootSite, 'ways' | 'standsFirst'>,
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
  stands.sort(compareCompiled);
  if (!standsFirst || stands.length === 1) return stands;
  // The one behind all others is never the first of two. One that never counts can still be the second one.
  return stands.filter((way) =>
    ways.some((other) => other !== way && !comesBehind(way, other, above)),
  );
}
