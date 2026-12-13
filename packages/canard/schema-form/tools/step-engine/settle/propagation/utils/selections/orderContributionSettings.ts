import type { ContributionInput } from '../../../types/engineContract/formInput';

/**
 * Read the optional reference precedence only for consumers choosing single-valued rules.
 * @param selected - Contributions in the existing declaration order.
 * @param inputOf - Contribution with the single-setting datum.
 * @returns Suppliers ordered for last-wins settings.
 */
export function orderContributionSettings<Entry>(
  selected: readonly Entry[],
  inputOf: (entry: Entry) => ContributionInput,
): readonly Entry[] {
  const authored = selected;
  const priorityOf = (entry: Entry) => inputOf(entry).referencePriority;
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
