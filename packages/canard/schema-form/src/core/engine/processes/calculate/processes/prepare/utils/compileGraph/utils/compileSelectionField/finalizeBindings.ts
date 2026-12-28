import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Resolve each external placeholder after its owning graph has its final count.
 * @param units - Graph units in outer-to-inner order.
 */
export function finalizeBindings(units: readonly CompileUnit[]): void {
  for (const unit of units) {
    const { graph } = unit;
    for (const list of unit.holders)
      for (let listIndex = 0; listIndex < list.length; listIndex++)
        if (list[listIndex] <= -2) list[listIndex] = graph.count - list[listIndex] - 2;
    for (const coordinate of unit.gateCoordinates ?? [])
      coordinate.occurrence = graph.count - coordinate.occurrence - 2;
    const parent = unit.parent?.graph;
    if (parent)
      for (let externalIndex = 0; externalIndex < graph.externals.length; externalIndex++)
        if (graph.externals[externalIndex] <= -2)
          graph.externals[externalIndex] = parent.count - graph.externals[externalIndex] - 2;
    for (const [id, plan] of graph.selections ?? [])
      if (id === plan.occurrence)
        graph.reads[id] = [
          ...new Set(
            [
              ...plan.contributions.flatMap(({ guards }) => guards),
              ...(plan.placeOrder?.pairs ?? []).map(({ gate }) => gate),
            ].map(({ occurrence }) => occurrence),
          ),
        ];
  }
}
