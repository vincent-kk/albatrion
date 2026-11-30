import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import { findItemBinding } from './findItemBinding';
import { sourceSlot } from './sourceSlot';

/**
 * Read a position's current binding without provisioning an unbound template.
 * @param sources - Installed sources owned by the form.
 * @param template - Layout of the array containing the position.
 * @param parent - Source of the containing array.
 * @param index - Physical position of the item.
 * @returns The current binding, pending input binding, or absence.
 */
export function readPositionBinding(
  sources: ReadonlyMap<string, FieldSource>,
  template: BlueprintNode,
  parent: FieldSource,
  index: number,
): ReturnType<typeof findItemBinding> {
  const path = [...parent.path, index];
  return findItemBinding(getItemEntries(template, index), ({ node }) =>
    sources.get(sourceSlot(path, node.id, parent.slot)),
  );
}
