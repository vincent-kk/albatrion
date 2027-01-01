import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { getHostDerived } from '../../../../foundations/utils/cache/derivedRecords';
import type { BlueprintChildEntry, BlueprintNode } from '../../types/node';

/** The entries of a template by the name they share. */
type EntriesByName = Map<string, BlueprintChildEntry[]>;

/**
 * Read the entries of one named child: a node for each container that its declarations give, which stand at one address.
 * @param template - Immutable analyzed node shared by runtime occurrences.
 * @param name - The name of the child.
 * @returns The entries in authored order, empty for a name that no declaration gives. The index is built at the first question.
 */
export const getChildEntries = (
  template: BlueprintNode,
  name: string,
): readonly BlueprintChildEntry[] => {
  const derived = getHostDerived<'entriesByName', EntriesByName>(template);
  if (!derived.entriesByName) {
    template.materializeChildren?.();
    const entries: EntriesByName = new Map();
    for (const entry of template.childEntries) {
      const known = entries.get(entry.name);
      if (known) known.push(entry);
      else entries.set(entry.name, [entry]);
    }
    derived.entriesByName = entries;
  }
  return derived.entriesByName.get(name) ?? EMPTY_ARRAY;
};
