import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';

/**
 * Order the declarations of one node as they lay out its fields: the whole target of a `$ref`, its fragments included,
 * before the declaration that refers to it. That declaration was collected before its target, so it moves behind the last
 * declaration of the target; of several that end there the innermost goes first. A declaration that several conditions bring
 * keeps the place of its first copy (`PropertyDeclaration.layoutId`).
 * @param context - Construction state that keeps where each target ends.
 * @param declarations - The declarations of the node in the order they were collected.
 * @returns The place of each declaration by id, or undefined when they lay out fields in their own order.
 */
export function readLayoutPlaces(
  { targetEnds, layoutPlaces }: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): ReadonlyMap<number, number> | undefined {
  if (
    declarations.length < 2 ||
    !declarations.some(
      ({ id, layoutId = id }) =>
        layoutId !== id || targetEnds?.has(id) || layoutPlaces?.has(id),
    )
  )
    return undefined;
  const placeOf = (id: number) => layoutPlaces?.get(id) ?? 0;
  const endOf = (id: number) => targetEnds?.get(id) ?? id;
  const placed = declarations.map(({ id, layoutId = id }) => ({
    id,
    layoutId,
  }));
  placed.sort(
    ({ layoutId: left }, { layoutId: right }) =>
      placeOf(left) - placeOf(right) ||
      endOf(left) - endOf(right) ||
      right - left,
  );
  return new Map(placed.map(({ id }, place) => [id, place]));
}
