import type { Blueprint } from '../../../../blueprint';
import type { FieldSource } from '../../../types/sourceState';
import { itemPositionKey } from '../../../utils/sources/itemPositionKey';

/**
 * List the fixed tuple positions installed at entry. Their templates stay at their authored
 * positions through an array edit, so such a position remains an existing position after the
 * edit vacates it, and a fresh lifetime there takes no default.
 * @param blueprint - Templates that declare each array's fixed prefix
 * @param sources - Installed sources at operation entry, before the caller's edit
 * @returns Keys of fixed positions inside their array's installed extent
 */
export function readAnchoredPositions(
  blueprint: Blueprint,
  sources: ReadonlyMap<string, FieldSource>,
): string[] {
  const anchored: string[] = [];
  for (const { path, parentSlot } of sources.values()) {
    const position = path.at(-1);
    const parent =
      parentSlot === undefined ? undefined : sources.get(parentSlot);
    if (typeof position !== 'number' || !parent) continue;
    const fixed = blueprint.nodes[parent.template]?.prefixItems?.length ?? 0;
    if (position < Math.min(fixed, parent.array?.length ?? 0))
      anchored.push(itemPositionKey(parent.slot, position));
  }
  return anchored;
}
