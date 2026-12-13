import type { EdgeInput } from '../../../../../types/engineContract/formInput';
import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Recognize reference bindings for whole-root admission (MODEL 82). Ordinary passes refuse an authored holder or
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
    let u: CompileUnit | null = unit, p = parent;
    u !== null;
    p = u.array, u = u.parent
  )
    for (let a = p; a >= 0; a = u.graph.parent[a]) {
      const ancestor = u.drafts[a].edge;
      if (ancestor.shape === edge.shape && ancestor.layout() === edge.layout())
        return !unit.ungatedReferences || u === unit;
    }
  return false;
}
