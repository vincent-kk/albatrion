import { ARRAY, OBJECT } from '../../../../constants/occurrenceKinds';
import type { Graph } from '../../../../types/graph';

/**
 * Appends the `produced` flag of every occurrence of `g` in id order: a container is produced when it is read or lies
 * inside a produced container (MODEL 212, "Order of evaluation and loops": reading an object reads every descendant),
 * and the root of an item template is produced when its array is.
 * @param g - A graph whose `produced` column is empty and whose parents precede their children in id order.
 * @param read - Per occurrence, whether something reads it (see `markReadContainers`).
 * @param rootProduced - Whether `g` is an item template of a produced array.
 */
export function markProduced(
  g: Graph,
  read: readonly boolean[],
  rootProduced: boolean,
): void {
  for (let id = 0; id < g.count; id++) {
    const k = g.kind[id];
    const up = g.parent[id];
    g.produced.push(
      (k === OBJECT || k === ARRAY) &&
        (read[id] || (up >= 0 ? g.produced[up] : id === 0 && rootProduced)),
    );
  }
}
