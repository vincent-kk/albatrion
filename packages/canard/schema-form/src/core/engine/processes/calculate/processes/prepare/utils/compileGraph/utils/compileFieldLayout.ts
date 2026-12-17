import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import { K_ARRAY, K_OBJECT } from '../../../../../structures/contract/utils/kinds/kindBits';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit, PendingArray } from '../../../types/compileUnit';
import { compileChildren } from './compileChildren';

/**
 * Bind the declared named route and queue independent item and reserved property templates (MODEL 86, 110).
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
  pending: PendingArray[],
  facets: readonly ContributionInput[],
  compileChild: Parameters<typeof compileChildren>[5],
): string | undefined {
  const { graph } = unit;
  if (graph.kind[id] === ARRAY && (graph.accept[id] & K_OBJECT) !== 0)
    graph.childByKey[id] = new Map();
  if (isPropertyShell && graph.kind[id] === OBJECT) {
    pending.push([unit, id, edge, true]);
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

/** Collect the names required by a named route in first-stated order. */
function readRequiredNames(
  facets: readonly ContributionInput[],
): readonly string[] {
  const named: string[] = [];
  for (const facet of facets)
    for (const name of facet.required ?? EMPTY_LIST)
      if (!named.includes(name)) named.push(name);
  return named;
}
