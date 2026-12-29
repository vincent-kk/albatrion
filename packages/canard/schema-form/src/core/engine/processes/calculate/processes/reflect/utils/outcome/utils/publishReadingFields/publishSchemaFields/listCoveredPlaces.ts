import type {
  Calculator,
  Reading,
} from '../../../../../../../structures/contract/types/calculator';

/**
 * List the places of a tuple that show the row standing there. A row that a condition closed leaves its place to the list.
 * @param engine - The engine at the outcome's boundary.
 * @param list - The reading of the list.
 */
export function listCoveredPlaces(
  engine: Calculator,
  { childRefs, absentRows }: Reading,
): readonly number[] {
  const length = absentRows?.tupleLength ?? 0;
  const places: number[] = [];
  for (const ref of childRefs ?? []) {
    const place = Number(engine.read(ref)?.segments.at(-1));
    // The rows stand in the order of their places, and those behind the tuple have none in what the list shows.
    if (!(place < length)) break;
    places.push(place);
  }
  return places;
}
