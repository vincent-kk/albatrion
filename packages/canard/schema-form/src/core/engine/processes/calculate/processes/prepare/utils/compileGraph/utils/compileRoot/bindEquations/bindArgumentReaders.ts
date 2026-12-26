import { LEAF } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import {
  evaluateSelected,
  readConsumed,
  readRecursiveConsumed,
} from '../../../../../../settle';

/** Attach how each expression reads its arguments: from their source, by its selected declaration or through a recursion. */
export function bindArgumentReaders(graph: Graph): void {
  const { evaluate, gateArgumentReads, recursiveReads, selections } = graph;
  const isRecursive = (local: number) =>
    graph.reads[local].some((read) => recursiveReads!.has(read - graph.count));
  const readPlain = readConsumed.bind(undefined, false, undefined);
  const readRecursive =
    recursiveReads && readRecursiveConsumed.bind(undefined, recursiveReads);
  graph.readConsumed = graph.kind.map((kind, local) => {
    const isSelected = kind === LEAF && selections?.has(local) === true;
    if (isSelected) evaluate![local] = evaluateSelected;
    if (readRecursive && isRecursive(local)) return readRecursive;
    const raws = gateArgumentReads?.get(local);
    return isSelected || raws
      ? readConsumed.bind(undefined, isSelected, raws)
      : readPlain;
  });
}
