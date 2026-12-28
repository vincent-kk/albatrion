import type { AnalysisContext } from '../../../../types/analysis';

/** Annotates the lazily created map; an argument-less `new Map()` would be `Map<any, any>`. */
type LayoutPlaces = Map<number, number>;

/**
 * Remember the place of an input for every declaration it brought.
 * @param context - Construction state that keeps the places.
 * @param place - The place among the inputs of the slot, when it is not their order.
 * @param firstId - Id of the first declaration of the input; the last one is the newest of the context.
 */
export function noteLayoutPlace(
  context: AnalysisContext,
  place: number | undefined,
  firstId: number,
): void {
  if (place === undefined) return;
  const places: LayoutPlaces = (context.layoutPlaces ??= new Map());
  for (let id = firstId; id < context.declarationId; id++)
    places.set(id, place);
}
