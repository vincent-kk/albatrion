import { compareNumberLists } from '../compute/compareNumberLists';
import type { ReferenceSettingPriority } from './referenceSettingPriority';

/** A holder keeps its original slots among declarations from other holders. */
interface SettingSlot {
  /** Position in structural order. */
  readonly index: number;
  /** Rank and hops of the supplier in this slot. */
  readonly priority: ReferenceSettingPriority;
}

/**
 * Order all suppliers of one reference holder by aligned rank, then by outermost differing hop count.
 * @param authored - Eligible declarations in increasing structural order.
 * @param priorityOf - The reference setting datum attached at collection.
 * @returns The original list unless its single-valued setting precedence changes.
 */
export function orderReferenceSettings<Entry>(
  authored: readonly Entry[],
  priorityOf: (declaration: Entry) => ReferenceSettingPriority | undefined,
): readonly Entry[] {
  if (authored.length < 2) return authored;
  let groups: Map<string, SettingSlot[]> | undefined;
  for (let index = 0; index < authored.length; index++) {
    const priority = priorityOf(authored[index]);
    if (!priority) continue;
    groups ??= new Map();
    const group = groups.get(priority.holder);
    const entry = { index, priority };
    if (group) group.push(entry);
    else groups.set(priority.holder, [entry]);
  }
  let ordered: Entry[] | undefined;
  for (const group of groups?.values() ?? []) {
    if (group.length < 2) continue;
    const sorted = group.slice().sort(({ priority: left }, { priority: right }) =>
      compareNumberLists(left.rank, right.rank) ||
      compareNumberLists(right.referenceDepths, left.referenceDepths),
    );
    for (let index = 0; index < group.length; index++) {
      const source = sorted[index].index;
      const destination = group[index].index;
      if (source !== destination) (ordered ??= authored.slice())[destination] = authored[source];
    }
  }
  return ordered ?? authored;
}
