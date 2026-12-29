import type { CompileUnit } from '../../../../types/compileUnit';
import type { RootSite, TemplatePlace } from '../../../../types/templatePlace';
import type { Decision, RowReader } from './types/rowReader';

/** The answer about a declaration that no condition closes. */
const ALWAYS: Decision = () => true;

/**
 * Bind how many places the tuple of a list has now. A place that closed pieces alone declare is none, and a row there is a
 * repeated one.
 * @param unit - The unit of the list.
 * @param list - The list.
 * @param around - Reads at the list.
 * @returns A function from what the reader reads to the number.
 */
export function bindTupleEnd(
  { graph, places = [] }: CompileUnit,
  list: number,
  around: RowReader,
): (facts: readonly unknown[]) => number {
  const length = graph.prefix[list]?.length ?? 0;
  const here = places.filter(({ id }) => id === list);
  const repeated = here.find(({ position }) => position === length);
  // Every place has the declarations of the repeated row as well. What else stands there is written in the tuple.
  const isOfTuple = ({ ways }: RootSite) =>
    !repeated?.candidates.some(({ contributions }) =>
      contributions.some(
        ({ schemaPath }) => schemaPath === ways[0].contributions[0].schemaPath,
      ),
    );
  const bindDeclared = (place: TemplatePlace, position: number) =>
    place.applies
      .filter((_, site) => isOfTuple(place.sites[site]))
      .map((question) =>
        question < 0
          ? ALWAYS
          : around.readAnswer(graph.answersAt!.get(list)![position][question]),
      );
  const tuple = here
    .flatMap(({ position = length, ...place }) =>
      position < length
        ? { end: position + 1, declared: bindDeclared(place, position) }
        : [],
    )
    .sort((left, right) => right.end - left.end);
  return (facts) =>
    tuple.find(({ declared }) => declared.some((applies) => applies(facts)))
      ?.end ?? 0;
}
