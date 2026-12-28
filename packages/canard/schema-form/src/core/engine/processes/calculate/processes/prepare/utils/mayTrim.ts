import { ARRAY } from '../../../structures/graph/constants/occurrenceKinds';
import type { Place } from './listPlacesBelow';

/**
 * Tell whether some declaration of a list turns `omitTrailingEmpty` on, whether it applies now or not.
 * @param place - The graph that declares the field, with bound options, and the field's coordinate in it.
 * @returns False for a field that is no list.
 */
export function mayTrim([graph, id]: Place): boolean {
  const contributions = graph.selections?.get(id)?.contributions ?? [];
  return (
    graph.kind[id] === ARRAY &&
    (graph.omitTrailingEmpty?.has(id) === true ||
      contributions.some(({ input }) => input.omitTrailingEmpty === true))
  );
}
