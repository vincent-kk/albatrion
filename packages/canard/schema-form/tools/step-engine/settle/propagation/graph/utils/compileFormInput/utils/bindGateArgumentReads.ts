import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * Bind special argument readings after external coordinates are resolved (MODEL 162, 202).
 * @param units - Compiled gated templates in outer-to-inner order.
 */
export function bindGateArgumentReads(units: readonly CompileUnit[]): void {
  for (const unit of units) {
    const { g } = unit;
    for (let id = 0; id < g.count; id++) {
      const raw = g.boundGates?.get(id)?.rawTarget;
      let inputs: Map<number, boolean> | undefined;
      for (const read of g.reads[id])
        if (raw === read || isSelectedRead(unit, read)) (inputs ??= new Map()).set(read, raw === read);
      if (inputs) (g.gateArgumentReads ??= new Map()).set(id, inputs);
    }
  }
}

/** Follow the same enclosing template coordinates as instance allocation. */
function isSelectedRead(unit: CompileUnit, local: number): boolean {
  while (local >= unit.g.count && unit.parent) {
    local = unit.g.externals[local - unit.g.count];
    unit = unit.parent;
  }
  return unit.g.selections?.has(local) === true;
}
