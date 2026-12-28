import type { State } from '../../../../structures/state/types/state';

/**
 * List occurrences in the preorder of a layout, a field before those below it, with one walk of the tree they span.
 * Cost: the occurrences, the ones around them, and a sort of the siblings on the way.
 * @param state - The state; reads the parents, which an occurrence keeps after it ended.
 * @param listed - The occurrences to list, all below the root or the root itself.
 * @param readPosition - Reads the place of an occurrence among its siblings in that layout.
 * @returns The occurrences, those at one place in the given order.
 */
export function listInPreorder(
  state: State,
  listed: ReadonlySet<number>,
  readPosition: (id: number) => number,
): number[] {
  const { parent } = state;
  const below = new Map<number, number[]>();
  const linked = new Set<number>();
  for (const id of listed)
    for (let at = id; !linked.has(at); at = parent[at]) {
      linked.add(at);
      const up = parent[at];
      if (up < 0) break;
      const children = below.get(up);
      if (children) children.push(at);
      else below.set(up, [at]);
    }
  const ordered: number[] = [];
  const waiting = [0];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    if (listed.has(id)) ordered.push(id);
    const children = below.get(id);
    if (!children) continue;
    if (children.length > 1) sortByPosition(children, readPosition);
    for (let index = children.length - 1; index >= 0; index--)
      waiting.push(children[index]);
  }
  return ordered;
}
/** Sort siblings in place, each asked for its place once. */
function sortByPosition(
  children: number[],
  readPosition: (id: number) => number,
): void {
  const places = new Map(children.map((id) => [id, readPosition(id)]));
  children.sort((left, right) => places.get(left)! - places.get(right)!);
}
