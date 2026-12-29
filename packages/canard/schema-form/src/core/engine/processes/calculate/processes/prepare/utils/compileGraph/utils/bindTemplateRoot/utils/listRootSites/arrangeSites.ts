import type { RootSite } from '../../../../../../types/templatePlace';
import type { RelatedSites } from './relateSites';

/** Annotates the lazily created sets by declaration; an argument-less `new Map()` would be `Map<any, any>`. */
type TiesBySite = Map<RootSite, Set<RootSite>>;

/**
 * Put the declarations at the root of a template in the order its key lists them in. Two whose order the place tells stand by
 * address, so that their order in the key tells nothing about the place.
 * @param sites - The declarations, by the ways that rank them.
 * @param related - How those of them can stand to each other that do not simply stand in this order.
 */
export function arrangeSites(
  sites: readonly RootSite[],
  related: readonly RelatedSites[],
): readonly RootSite[] {
  const ties: TiesBySite = new Map();
  for (const { left, right, relations } of related) {
    const [{ authoredOrder, settingOrder }] = relations;
    if (relations.length === 1 && authoredOrder && settingOrder) continue;
    for (const [one, other] of [[left, right], [right, left]])
      ties.set(one, (ties.get(one) ?? new Set()).add(other));
  }
  const rest = [...sites];
  const arranged: RootSite[] = [];
  while (rest.length) {
    // Only a declaration tied to all that are left before it, the first one among them, can come next.
    const tied = ties.get(rest[0]);
    const open = tied
      ? rest.filter((site, index) => {
          const own = ties.get(site);
          return rest.slice(0, index).every((other) => own?.has(other));
        })
      : rest.slice(0, 1);
    const next = open.reduce((one, other) =>
      other.address < one.address ? other : one,
    );
    arranged.push(next);
    rest.splice(rest.indexOf(next), 1);
  }
  return arranged;
}
