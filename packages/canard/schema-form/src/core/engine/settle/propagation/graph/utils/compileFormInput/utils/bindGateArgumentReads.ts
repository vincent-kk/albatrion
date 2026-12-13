import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Bind special argument readings after external coordinates are resolved (MODEL 162, 202).
 * @param units - Compiled gated templates in outer-to-inner order.
 */
export function bindGateArgumentReads(units: readonly CompileUnit[]): void {
  for (const unit of units) {
    const { graph } = unit;
    for (let id = 0; id < graph.count; id++) {
      const raw = graph.boundGates?.get(id)?.rawTarget;
      let inputs: Map<number, boolean> | undefined;
      for (const read of graph.reads[id])
        if (raw === read || isSelectedRead(unit, read))
          (inputs ??= new Map()).set(read, raw === read);
      if (inputs) (graph.gateArgumentReads ??= new Map()).set(id, inputs);
    }
  }
}

/** Follow the same enclosing template coordinates as instance allocation. */
function isSelectedRead(unit: CompileUnit, local: number): boolean {
  while (local >= unit.graph.count && unit.parent) {
    local = unit.graph.externals[local - unit.graph.count];
    unit = unit.parent;
  }
  return unit.graph.selections?.has(local) === true;
}
