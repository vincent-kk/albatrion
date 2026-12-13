import type { BlueprintNode } from '../../../../../../blueprint';
import type { ModelValue } from '../../../../../types/modelData';
import { excludesStoredChild } from './excludesStoredChild';
import type {
  StoredChildKey,
  StoredChildOwner,
  StoredPortion,
} from './storedPortion';

/**
 * Select a child portion, falling back to candidate storage if projection is deferred.
 * @param owner - Parent's selected store, templates and candidate projections.
 * @param part - Literal key or numeric position in the parent.
 * @param fallback - Value embedded directly in the parent payload.
 * @param layouts - Possible storage templates for the child.
 * @returns Eligible portion to read recursively, or absence for an excluded address.
 */
export function readStoredChild(
  owner: StoredChildOwner,
  part: StoredChildKey,
  fallback: ModelValue,
  layouts: readonly BlueprintNode[],
): StoredPortion | undefined {
  const { index, source, store } = owner;
  if (excludesStoredChild(index, owner.layouts, part)) return undefined;
  const opaque = owner.opaque.flatMap((shape) => {
    const child = shape.child(part);
    return child ? [child] : [];
  });
  if (opaque.some(({ isDerived }) => isDerived)) return undefined;
  const projected = owner.children.get(part);
  const template = layouts[0];
  const child =
    projected?.source ??
    (source?.rawContainer && template
      ? store.get(
          owner.resolveSourceSlot(
            [...source.path, part],
            template.id,
            source.slot,
          ),
        )
      : undefined);
  return {
    value: child ? child.value : fallback,
    source: child,
    projected,
    store,
    opaque,
  };
}
