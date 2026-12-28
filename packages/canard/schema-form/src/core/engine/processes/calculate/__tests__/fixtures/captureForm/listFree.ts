import type { State } from '../../../structures/state/types/state';

/**
 * List the occurrences of retired ranges. A later instance resets every column of them, and only their generation has to
 * keep growing.
 * @param state - The form; read only.
 * @returns The occurrences no field, condition or cell has.
 */
export function listFree({
  freeRanges,
  template,
}: Pick<State, 'freeRanges' | 'template'>): readonly number[] {
  const regions = new Set(
    template.flatMap(({ propertyRegions }) => [
      ...(propertyRegions?.values() ?? []),
    ]),
  );
  return [...freeRanges].flatMap(([graph, bases]) => {
    // The root of a recursive region is the property that opened it, which stays with its parent.
    const length = regions.has(graph) ? graph.count - 1 : graph.count;
    return bases.flatMap((base) =>
      Array.from({ length }, (_, index) => base + index),
    );
  });
}
