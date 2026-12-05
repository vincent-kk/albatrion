import type { FieldSource } from '../../../../../types/sourceState';
import type { ProjectedField } from '../../../../types/projectedField';
import type { StoredChildKey } from './storedPortion';

/**
 * Index the projected child candidates that belong to a split source.
 * @param parent - Owner of the split storage bindings.
 * @param projected - Working candidate projection, if available.
 * @returns Direct candidate projections in the typed property and item spaces.
 */
export function indexStoredChildren(
  parent: FieldSource | undefined,
  projected: ProjectedField | undefined,
): ReadonlyMap<StoredChildKey, ProjectedField> {
  const result = new Map<StoredChildKey, ProjectedField>();
  if (!parent?.rawContainer) return result;
  for (const child of projected?.equationChildren ??
    projected?.children ??
    []) {
    const part = child.source.path.at(-1);
    if (
      part !== undefined &&
      child.template.kind !== 'virtual' &&
      child.source.parentSlot === parent.slot &&
      (child.isLive || !result.has(part))
    )
      result.set(part, child);
  }
  return result;
}
