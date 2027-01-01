import type { WalkGraph } from '../../../../../../../foundations/utils/walks/types/walkGraph';
import type { SlotWalk, WalkWay } from '../../../../graph/types/selection';

/**
 * Create the graph of what the open ways lead to, from each reference and piece on.
 * @param open - The open ways by position.
 * @param bare - The references that hold nothing else.
 */
export function createWalkGraph(
  open: readonly (readonly WalkWay[])[],
  bare: SlotWalk['bare'],
): WalkGraph<number> {
  const targets: (number | undefined)[] = open.map(() => undefined);
  const pieces = open.map(
    (): { node: number; place: readonly [number, number] }[] => [],
  );
  open.forEach((ways, node) => {
    for (const { from, place } of ways) {
      if (from === undefined) continue;
      if (place) pieces[from].push({ node, place });
      else targets[from] = node;
    }
  });
  return {
    readTarget: (node) => targets[node],
    readPieces: (node) => pieces[node],
    isBareReference: (node) => bare.has(node),
  };
}
