import type {
  RootSite,
  TemplateOrder,
} from '../../../../../../types/templatePlace';
import { comeTogether } from './comeTogether';
import { divideWays } from './divideWays';
import { relateSites } from './relateSites';

/**
 * Tell whether some declarations stand to each other alike whichever of their ways count, as a reference and its target do, or
 * a field of a definition and the same field in one of its pieces. They come together then (`comeTogether`). The second one that
 * stands for a declaration (`repeatSite`) is at an earlier way than the others whenever it applies.
 * @param sites - The declarations. Nothing changes the order of those they extend.
 * @param above - The order of the root declarations of the enclosing template.
 */
export function standAlike(
  sites: readonly RootSite[],
  above: TemplateOrder | undefined,
): boolean {
  const lasts = sites.filter(({ standsFirst }) => !standsFirst);
  const compared = lasts.length ? lasts : sites;
  const [{ stands }] = compared;
  if (!comeTogether(compared.map((site) => site.stands))) return false;
  const describe = (at: number) => {
    const readWay = (site: RootSite) => site.stands[at];
    const ordered = compared
      .slice()
      .sort(
        (left, right) =>
          readWay(left).standing.position - readWay(right).standing.position,
      );
    return JSON.stringify([
      ordered.map(({ address }) => address),
      relateSites(ordered, above, readWay).map(({ left, right, relation }) => [
        left.address,
        right.address,
        relation,
      ]),
    ]);
  };
  const expected = describe(0);
  if (stands.some((_, at) => at > 0 && describe(at) !== expected)) return false;
  if (compared.length === sites.length) return true;
  const isPrefix = ({ ways, stands: own }: RootSite) => {
    const last = lasts.find((site) => site.ways === ways);
    return own.every((way, at) => way === last?.stands[at]);
  };
  return (
    sites.every((site) => !site.standsFirst || isPrefix(site)) &&
    (stands.length === 2 || standApart(compared, stands.length, above))
  );
}

/** Tell whether everything at one way of the declarations stands before everything at the next one. */
function standApart(
  sites: readonly RootSite[],
  count: number,
  above: TemplateOrder | undefined,
): boolean {
  const owners = Array.from({ length: count }, (_, at) => ({ at }));
  const ways = owners.flatMap((site) =>
    sites.map(({ stands }) => ({ site, way: stands[site.at] })),
  );
  return divideWays(ways, above).length === count;
}
