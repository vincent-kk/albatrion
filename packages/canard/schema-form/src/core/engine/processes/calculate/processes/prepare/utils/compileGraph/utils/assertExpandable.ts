import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { readBindingDeclaration } from './readBindingDeclaration';
import { readBindingKey } from './readBindingKey';

/**
 * Assert that an edge does not come back below itself inside its own unit, where it would expand without end. Every property
 * on a cycle leaves its children to a region (`readAdmissionFeatures`), and an edge that comes back in another unit has a
 * region or a row that takes over the expansion, so a failure here is a cycle the scan missed. The root of a region stands for the
 * property that left its children to it, and carries all edges of the address, also one of another kind that is on no cycle.
 * @param unit - The unit the field is compiled in.
 * @param parent - The field's parent occurrence in `unit`, -1 for the unit's root.
 * @param edge - The edge that binds the field.
 * @throws Error when it does (an internal error).
 */
export function assertExpandable(
  unit: CompileUnit,
  parent: number,
  edge: EdgeInput,
): void {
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
      ) {
        if (index !== unit || (index.isPropertyRegion && innerIndex === 0))
          return;
        throw new Error(
          `internal: ${readBindingDeclaration(edge)} comes back inside its own template`,
        );
      }
    }
}
