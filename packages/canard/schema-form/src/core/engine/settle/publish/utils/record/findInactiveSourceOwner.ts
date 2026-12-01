import type { Blueprint } from '../../../../blueprint';
import type { FieldSource } from '../../../types/sourceState';

/**
 * Locate the live record whose inactive projection lists this source.
 * @param blueprint - Authored item candidates of each installed array
 * @param sources - Committed store keyed by binding
 * @param live - Published records keyed by live binding
 * @param source - Inactive source to publish
 * @returns Owning record, or absence when an enclosing array packs this data in its own value
 */
export function findInactiveSourceOwner<Self>(
  blueprint: Blueprint,
  sources: ReadonlyMap<string, FieldSource>,
  live: ReadonlyMap<string, Self>,
  source: FieldSource,
): Self | undefined {
  let child = source;
  let slot = child.parentSlot;
  while (slot !== undefined) {
    const host = live.get(slot);
    if (host !== undefined) return host;
    const parent = sources.get(slot);
    if (!parent) return undefined;
    if (parent.rawContainer === 'array') {
      const index = child.path.at(-1);
      if (parent.array?.isExtentOnly || typeof index !== 'number')
        return undefined;
      const template = blueprint.nodes[parent.template];
      const candidates =
        index < (template.prefixItems?.length ?? 0)
          ? template.prefixItemCandidates?.[index]
          : template.itemCandidates;
      if (!candidates || candidates.length < 2) return undefined;
    }
    child = parent;
    slot = child.parentSlot;
  }
  return undefined;
}
