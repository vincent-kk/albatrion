import type { CompileUnit } from '../../../../../types/compileUnit';

/**
 * Resolve each external placeholder after its owning graph has its final count.
 * @param units - Graph units in outer-to-inner order.
 */
export function finalizeBindings(units: readonly CompileUnit[]): void {
  for (const unit of units) {
    const { g } = unit;
    for (const list of unit.holders) for (let i = 0; i < list.length; i++) if (list[i] <= -2) list[i] = g.count - list[i] - 2;
    for (const coordinate of unit.gateCoordinates ?? []) coordinate.occurrence = g.count - coordinate.occurrence - 2;
    const parent = unit.parent?.g;
    if (parent) for (let i = 0; i < g.externals.length; i++) if (g.externals[i] <= -2) g.externals[i] = parent.count - g.externals[i] - 2;
    for (const [id, plan] of g.selections ?? []) if (id === plan.occurrence)
      g.reads[id] = [...new Set(plan.contributions.flatMap(({ gates }) => gates.map(({ occurrence }) => occurrence)))];
  }
}
