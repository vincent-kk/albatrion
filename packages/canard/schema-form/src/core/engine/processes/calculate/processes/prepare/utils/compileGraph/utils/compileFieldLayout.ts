import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import { K_ARRAY, K_OBJECT } from '../../../../../structures/contract/utils/kinds/kindBits';
import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingTemplate } from '../../../types/compileUnit';
import { compileChildren } from './compileChildren';
import { readRequiredNames } from './readRequiredNames';

/**
 * Bind the declared named route and queue independent item and reserved property templates.
 * @param unit - The compiled field's unit.
 * @param edge - The field's binding and its declared children.
 * @param id - Local coordinate already allocated to the field.
 * @param isPropertyShell - Whether the named route is a reserved recursive region.
 * @param pending - Worklist of item templates and reserved regions.
 * @param facets - The field's selected contributions, which can require names on the object route.
 * @param compileChild - Compile one child without importing the caller.
 * @returns The first unsupported child feature, when present.
 */
export function compileFieldLayout(
  unit: CompileUnit,
  edge: EdgeInput,
  id: number,
  isPropertyShell: boolean,
  pending: PendingTemplate[],
  facets: readonly ContributionInput[],
  compileChild: Parameters<typeof compileChildren>[5],
): string | undefined {
  const { graph } = unit;
  if (graph.kind[id] === ARRAY && (graph.accept[id] & K_OBJECT) !== 0)
    graph.childByKey[id] = new Map();
  if (isPropertyShell && graph.kind[id] === OBJECT) {
    pending.push([unit, id, edge, [edge], true]);
    return undefined;
  }
  if (
    graph.template[id] === null &&
    ((graph.accept[id] & K_ARRAY) !== 0 || !graph.childByKey[id])
  )
    pending.push([unit, id, edge]);
  return graph.childByKey[id]
    ? compileChildren(
        unit,
        edge,
        id,
        readRequiredNames(facets),
        pending,
        compileChild,
      )
    : undefined;
}
