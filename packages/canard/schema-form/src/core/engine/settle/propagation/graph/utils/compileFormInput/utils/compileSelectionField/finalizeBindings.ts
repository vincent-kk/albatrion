import type { CompileUnit } from '../../../../../types/compileUnit';

/**
 * Resolve each external placeholder after its owning graph has its final count.
 * @param units - Graph units in outer-to-inner order.
 */
export function finalizeBindings(units: readonly CompileUnit[]): void {
  for (const unit of units) {
    const { graph } = unit;
    for (const list of unit.holders)
      for (let i = 0; i < list.length; i++)
        if (list[i] <= -2) list[i] = graph.count - list[i] - 2;
    for (const coordinate of unit.gateCoordinates ?? [])
      coordinate.occurrence = graph.count - coordinate.occurrence - 2;
    const parent = unit.parent?.graph;
    if (parent)
      for (let i = 0; i < graph.externals.length; i++)
        if (graph.externals[i] <= -2)
          graph.externals[i] = parent.count - graph.externals[i] - 2;
    for (const [id, plan] of graph.selections ?? [])
      if (id === plan.occurrence)
        graph.reads[id] = [
          ...new Set(
            plan.contributions.flatMap(({ gates }) =>
              gates.map(({ occurrence }) => occurrence),
            ),
          ),
        ];
  }
}
