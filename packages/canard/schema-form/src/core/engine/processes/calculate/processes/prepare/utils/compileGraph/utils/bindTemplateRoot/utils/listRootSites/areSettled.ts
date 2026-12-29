import type {
  RootSite,
  RootWay,
  TemplateOrder,
} from '../../../../../../types/templatePlace';
import { comesBehind } from '../comesBehind';
import { readCompiledStand } from '../readCompiledStand';
import { relateWays } from '../relateWays';
import { excludesWay } from './areSettled/excludesWay';

/**
 * Tell whether some declarations stand to each other as they do where the template is compiled whenever two of them apply
 * together, whichever of their ways count. So do a reference and its target, a field of a definition and the same field in one
 * of its pieces, and a declaration and the second one that stands for it (`repeatSite`). Only a declaration that can stand at
 * several ways is compared with the others, and the first two that can stand otherwise end it.
 * @param sites - The declarations. Nothing changes the order of those they extend.
 * @param above - The order of the root declarations of the enclosing template.
 */
export function areSettled(
  sites: readonly RootSite[],
  above: TemplateOrder | undefined,
): boolean {
  const seen = new Set<RootSite>();
  return sites
    .filter(({ stands }) => stands.length > 1)
    .every((site) => {
      seen.add(site);
      return sites.every(
        (other) => seen.has(other) || haveOneRelation(site, other, above),
      );
    });
}

/** Tell whether two declarations stand to each other in one way at every place where both apply. */
function haveOneRelation(
  left: RootSite,
  right: RootSite,
  above: TemplateOrder | undefined,
): boolean {
  const describe = (one: RootWay, other: RootWay) =>
    Object.values(relateWays(one, other)).join();
  const compiled = describe(readCompiledStand(left), readCompiledStand(right));
  return left.stands.every((one) =>
    right.stands.every((other) => {
      // Two that stand for one declaration never do so at the same way.
      if (one === other || describe(one, other) === compiled) return true;
      if (excludesWay(one, other)) return true;
      const open = [...one.conditionNames, ...other.conditionNames];
      return (
        isPassed(left, one, open, above) || isPassed(right, other, open, above)
      );
    }),
  );
}

/** Tell whether another way of a declaration is open whenever some conditions hold and counts instead of one way. */
const isPassed = (
  { ways, standsFirst }: RootSite,
  at: RootWay,
  open: readonly string[],
  above: TemplateOrder | undefined,
): boolean =>
  ways.some(
    (way) =>
      way !== at &&
      way.conditionNames.every((name) => open.includes(name)) &&
      (standsFirst ? comesBehind(at, way, above) : comesBehind(way, at, above)),
  );
