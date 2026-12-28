import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { readBindingDeclaration } from './readBindingDeclaration';
import { readBindingKey } from './readBindingKey';

/**
 * A repeated layout in this unit cannot expand again. Only a precomputed back edge to a different
 * template has a region or row that can take over the expansion.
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
  const declaration = readBindingDeclaration(edge);
  for (
    let index: CompileUnit | null = unit, parentOccurrence = parent;
    index !== null;
    parentOccurrence = index.array, index = index.parent
  )
    for (let innerIndex = parentOccurrence; innerIndex >= 0; innerIndex = index.graph.parent[innerIndex]) {
      const ancestor = index.drafts[innerIndex].edge;
      if (
        readBindingDeclaration(ancestor) === declaration &&
        readBindingKey([ancestor]) === readBindingKey([edge])
      )
        return !unit.compilation.admission?.recursiveProperties || index === unit;
    }
  return false;
}
