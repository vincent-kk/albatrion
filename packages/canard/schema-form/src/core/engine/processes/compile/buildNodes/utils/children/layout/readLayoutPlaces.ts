import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';

/**
 * Order the declarations of one node as they lay out its fields (`noteLayoutPlaces`). A declaration that several conditions bring
 * to a template keeps the place of its first copy (`PropertyDeclaration.layoutId`).
 * @param context - Construction state that keeps the places.
 * @param declarations - The declarations of the node in the order they were collected.
 * @returns The place of each declaration by id, or undefined when they lay out fields in their own order.
 */
export function readLayoutPlaces(
  { layoutPlaces }: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): ReadonlyMap<number, number> | undefined {
  if (
    declarations.length < 2 ||
    !declarations.some(
      ({ id, layoutId = id }) => layoutId !== id || layoutPlaces?.has(id),
    )
  )
    return undefined;
  const readPlace = ({ id, layoutId = id }: PropertyDeclaration) =>
    layoutPlaces?.get(layoutId) ?? layoutId;
  const placed = declarations
    .slice()
    .sort((left, right) => readPlace(left) - readPlace(right));
  return new Map(placed.map(({ id }, place) => [id, place]));
}
