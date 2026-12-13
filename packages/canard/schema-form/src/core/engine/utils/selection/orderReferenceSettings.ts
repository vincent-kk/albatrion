import type { ReferenceSettingPriority } from './referenceSettingPriority';

/**
 * Order only plain suppliers in equal-rank groups within a reference chain.
 * @param authored - Eligible declarations in increasing structural order.
 * @param priorityOf - The reference setting datum attached at collection.
 * @returns The original list unless its single-valued setting precedence changes.
 */
export function orderReferenceSettings<Entry>(
  authored: readonly Entry[],
  priorityOf: (declaration: Entry) => ReferenceSettingPriority | undefined,
): readonly Entry[] {
  if (authored.length < 2) return authored;
  let groups: Map<string, { index: number; depth: number }[]> | undefined;
  for (let index = 0; index < authored.length; index++) {
    const priority = priorityOf(authored[index]);
    if (!priority) continue;
    groups ??= new Map();
    const key = JSON.stringify([priority.holder, priority.rank]);
    const group = groups.get(key);
    const entry = { index, depth: priority.referenceDepth };
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  let ordered: Entry[] | undefined;
  for (const group of groups?.values() ?? []) {
    if (!group.some(({ depth }) => depth !== group[0].depth)) continue;
    const sorted = group.slice().sort((left, right) => right.depth - left.depth);
    for (let index = 0; index < group.length; index++) {
      const source = sorted[index].index;
      const destination = group[index].index;
      if (source !== destination) (ordered ??= authored.slice())[destination] = authored[source];
    }
  }
  return ordered ?? authored;
}
