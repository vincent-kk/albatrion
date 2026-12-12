import type { CompileUnit } from '../../../../types/compileUnit';
import type { EdgeInput } from '../../../../../types/engineContract/formInput';

/**
 * Tell whether an edge enters a reference, which the compiled scope refuses as `ref`: it names a `$ref` holder, or it
 * binds the shape and layout of a field on its own ancestor path (the enclosing fields of its unit, then the array field
 * and the enclosing fields of every outer unit). The second test is the one that stops a recursive item template, whose
 * edge carries no holder but repeats an ancestor's layout object (`layout()` returns one object per edge, so a finite
 * input has finitely many, and a path that repeats none is at most as deep as their count).
 * @param unit - The unit the field is compiled in.
 * @param parent - The field's parent occurrence in `unit`, -1 for the unit's root.
 * @param edge - The edge that binds the field.
 * @returns True when the field would expand a reference.
 */
export function isReferenceEdge(unit: CompileUnit, parent: number, edge: EdgeInput): boolean {
  if (edge.holder !== undefined) return true;
  for (let u: CompileUnit | null = unit, p = parent; u !== null; p = u.array, u = u.parent)
    for (let a = p; a >= 0; a = u.g.parent[a]) {
      const ancestor = u.drafts[a].edge;
      if (ancestor.shape === edge.shape && ancestor.layout() === edge.layout()) return true;
    }
  return false;
}
