import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Mark the position cells whose target is an item of an array that some declaration lets trim its output.
 * @param graph - A graph with bound options; the addresses of such cells gain `trims`.
 * @returns The arrays those cells read, as the graph and coordinate that declare each.
 */
export function markTrimmedPositions(
  graph: Graph,
): [graph: Graph, array: number][] {
  const arrays: [graph: Graph, array: number][] = [];
  graph.position.forEach((address, cell) => {
    if (!address || address.steps[address.steps.length - 1].length > 0) return;
    let holder = graph;
    let array = address.array;
    address.templates.slice(0, -1).forEach((template, level) => {
      holder = template;
      array = 0;
      for (const name of address.steps[level])
        array = template.childByKey[array]!.get(name)![0];
    });
    if (!mayTrim(holder, array)) return;
    graph.position[cell] = { ...address, trims: true };
    arrays.push([holder, array]);
  });
  return arrays;
}
/** Tell whether some declaration of an array turns `omitTrailingEmpty` on. */
function mayTrim(graph: Graph, array: number): boolean {
  const contributions = graph.selections?.get(array)?.contributions ?? [];
  return (
    graph.omitTrailingEmpty?.has(array) === true ||
    contributions.some(({ input }) => input.omitTrailingEmpty === true)
  );
}
