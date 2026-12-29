import { LEAF } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import {
  evaluateSelected,
  readConsumed,
  readRecursiveConsumed,
} from '../../../../../../settle';

/** Attach how each expression reads its arguments: by its selected declaration, through a recursion or as they stand. */
export function bindArgumentReaders(graph: Graph): void {
  const { evaluate, recursiveReads, selections } = graph;
  const isRecursive = (local: number) =>
    graph.reads[local].some((read) => recursiveReads!.has(read - graph.count));
  const readPlain = readConsumed.bind(undefined, false);
  const readSelected = readConsumed.bind(undefined, true);
  const readMoving =
    recursiveReads &&
    [false, true].map((isSelected) =>
      readRecursiveConsumed.bind(undefined, recursiveReads, isSelected),
    );
  graph.readConsumed = graph.kind.map((kind, local) => {
    const isSelected = kind === LEAF && selections?.has(local) === true;
    if (isSelected) evaluate![local] = evaluateSelected;
    if (readMoving && isRecursive(local)) return readMoving[Number(isSelected)];
    return isSelected ? readSelected : readPlain;
  });
}
