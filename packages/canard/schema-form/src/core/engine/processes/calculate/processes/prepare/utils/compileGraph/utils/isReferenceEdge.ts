import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';

/**
 * Recognize reference bindings for whole-root admission. Ordinary passes refuse an authored holder or
 * a repeated ancestor layout. The ungated reference pass follows the holder and cuts back edges before expansion.
 * @param unit - The unit the field is compiled in.
 * @param parent - The field's parent occurrence in `unit`, -1 for the unit's root.
 * @param edge - The edge that binds the field.
 * @returns True when this pass must refuse the edge as `ref`.
 */
export function isReferenceEdge(
  unit: CompileUnit,
  parent: number,
  edge: EdgeInput,
): boolean {
  if (edge.holder !== undefined && !unit.ungatedReferences) return true;
  for (
    let index: CompileUnit | null = unit, parentOccurrence = parent;
    index !== null;
    parentOccurrence = index.array, index = index.parent
  )
    for (let innerIndex = parentOccurrence; innerIndex >= 0; innerIndex = index.graph.parent[innerIndex]) {
      const ancestor = index.drafts[innerIndex].edge;
      if (ancestor.shape === edge.shape && ancestor.layout() === edge.layout())
        return !unit.compilation.admission?.recursiveProperties || index === unit;
    }
  return false;
}
