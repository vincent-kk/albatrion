import { LEAF } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import {
  evaluateSelected,
  readConsumed,
  readFormulaFacts,
  readRecursiveConsumed,
} from '../../../../../../settle';

/** Attach how each expression reads its arguments: with what a formula remembers beside them, through a recursion or as they stand. */
export function bindArgumentReaders(graph: Graph): void {
  const { evaluate, recursiveReads, selections } = graph;
  const isRecursive = (local: number) =>
    graph.reads[local].some((read) => recursiveReads!.has(read - graph.count));
  const bindMoving = (read: typeof readConsumed) =>
    recursiveReads && readRecursiveConsumed.bind(undefined, recursiveReads, read);
  const readMoving = bindMoving(readConsumed);
  const readMovingFormula = bindMoving(readFormulaFacts);
  graph.readConsumed = graph.kind.map((kind, local) => {
    const isSelected = kind === LEAF && selections?.has(local) === true;
    if (isSelected) evaluate![local] = evaluateSelected;
    const isFormula = isSelected || graph.formulaSites[local] !== undefined;
    if (recursiveReads && isRecursive(local))
      return (isFormula ? readMovingFormula : readMoving)!;
    return isFormula ? readFormulaFacts : readConsumed;
  });
}
