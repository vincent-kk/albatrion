import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { readBindingKey } from './readBindingKey';

/**
 * Tell whether an edge comes back below itself inside its own unit, where it cannot expand again. One that comes back in
 * another unit has a region or a row that takes over the expansion.
 * @param unit - The unit the field is compiled in.
 * @param parent - The field's parent occurrence in `unit`, -1 for the unit's root.
 * @param edge - The edge that binds the field.
 * @returns True when the compiler must refuse the edge as `ref`.
 */
export function isReferenceEdge(
  unit: CompileUnit,
  parent: number,
  edge: EdgeInput,
): boolean {
  for (
    let index: CompileUnit | null = unit, parentOccurrence = parent;
    index !== null;
    parentOccurrence = index.parentOccurrence, index = index.parent
  )
    for (let innerIndex = parentOccurrence; innerIndex >= 0; innerIndex = index.graph.parent[innerIndex]) {
      const ancestor = index.drafts[innerIndex].edge;
      if (
        ancestor === edge ||
        (edge.holder !== undefined &&
          ancestor.holder === edge.holder &&
          readBindingKey([ancestor]) === readBindingKey([edge]))
      )
        return index === unit;
    }
  return false;
}
