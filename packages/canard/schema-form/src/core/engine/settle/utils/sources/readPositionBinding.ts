import type { BlueprintChildEntry, BlueprintNode } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import { readStorageEntries } from './readStorageEntries';
import { sourceSlot } from './sourceSlot';

/**
 * Read a position's current binding without provisioning an unbound template.
 * @param sources - Installed sources owned by the form.
 * @param template - Layouts of the array containing the position.
 * @param parent - Source of the containing array.
 * @param index - Physical position of the item.
 * @returns The position's single stored source and an authored template to read it.
 */
export function readPositionBinding(
  sources: ReadonlyMap<string, FieldSource>,
  template: BlueprintNode | readonly BlueprintNode[],
  parent: FieldSource,
  index: number,
): { entry: BlueprintChildEntry; source: FieldSource } | undefined {
  const path = [...parent.path, index];
  const entries = readStorageEntries(
    'id' in template ? [template] : template,
    index,
  );
  const first = entries[0];
  if (!first) return undefined;
  const source = sources.get(sourceSlot(path, first.node.id, parent.slot));
  if (!source) return undefined;
  const entry =
    entries.find(({ node }) => node.id === source.template) ?? first;
  return { entry, source };
}
