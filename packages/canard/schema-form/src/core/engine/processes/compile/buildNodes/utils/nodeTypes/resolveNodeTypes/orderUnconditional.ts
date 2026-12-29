import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type { Arrival } from '../../../../../../foundations/utils/walks/types/walkGraph';
import { compareMeetings } from '../../../../../../foundations/utils/walks/utils/compareMeetings';
import type {
  PropertyDeclaration,
  SchemaFragment,
} from '../../../../../../structures/blueprint';

/** Where a fragment stands by its first way without a condition; undefined where every way has one. */
type FirstWay = Arrival<number> | undefined;

/**
 * Put declarations that always apply in the order in which they are written at their first way without a condition, to tell which
 * one contradicts those before it. They are listed by their first way, which can have a condition. Reads the ways up to the
 * root of the form, so it serves a schema that is refused anyway.
 * @param fragments - The fragments with their ways.
 * @param declarations - The declarations, by their first way.
 * @returns A new list; those without such a way stay last.
 */
export function orderUnconditional(
  fragments: readonly Pick<SchemaFragment, 'ways'>[],
  declarations: readonly PropertyDeclaration[],
): readonly PropertyDeclaration[] {
  const known = new Map<number, FirstWay>();
  const compare = (left: Arrival<number>, right: Arrival<number>): number =>
    compareNumberLists(left.rank, right.rank) ||
    compareMeetings(left, right, false);
  const read = (node: number): FirstWay => {
    if (known.has(node)) return known.get(node);
    const { ways } = fragments[node];
    // A definition that holds itself is written first where it is not below itself.
    known.set(node, undefined);
    const [first] = ways
      .flatMap(({ holderId, place, gates }): Arrival<number>[] => {
        const holder = gates.length === 0 ? read(holderId) : undefined;
        if (!holder) return [];
        const { rank, hops } = holder;
        return [
          place
            ? { node, rank: [...rank, ...place], hops: [...hops, 0] }
            : { node, rank, hops: [...hops.slice(0, -1), hops.at(-1)! + 1] },
        ];
      })
      .sort(compare);
    const way = ways.length === 0 ? { node, rank: [], hops: [0] } : first;
    known.set(node, way);
    return way;
  };
  return declarations.slice().sort((one, other) => {
    const [left, right] = [read(one.fragmentId), read(other.fragmentId)];
    if (left && right) return compare(left, right);
    return Number(!left) - Number(!right);
  });
}
