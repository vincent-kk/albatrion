import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Appends the `produced` flag of every occurrence of `graph` in id order: a container is produced when it is read or lies
 * inside a produced container (MODEL 212, "Order of evaluation and loops": reading an object reads every descendant),
 * and the root of an item template is produced when its array is.
 * @param graph - A graph whose `produced` column is empty and whose parents precede their children in id order.
 * @param read - Per occurrence, whether something reads it (see `markReadContainers`).
 * @param rootProduced - Whether `graph` is an item template of a produced array.
 */
export function markProduced(
  graph: Graph,
  read: readonly boolean[],
  rootProduced: boolean,
): void {
  for (let id = 0; id < graph.count; id++) {
    const occurrenceKind = graph.kind[id];
    const up = graph.parent[id];
    graph.produced.push(
      (occurrenceKind === OBJECT || occurrenceKind === ARRAY) &&
        (read[id] || (up >= 0 ? graph.produced[up] : id === 0 && rootProduced)),
    );
  }
}
