import type { GateInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { readDirectGate } from './readDirectGate';

/**
 * Find the direct gate guaranteed by an ancestor’s liveness.
 * @param unit - The starting template or root unit.
 * @param parent - The field's structural parent in that unit.
 * @param steps - The authored host's distance above the field.
 * @returns The ancestor’s direct gate when it has a fixed declaration, or undefined.
 */
export function readGateAncestor(
  unit: CompileUnit,
  parent: number,
  steps: number,
): GateInput | undefined {
  for (let step = 1; step <= steps; step++) {
    if (parent < 0) {
      if (!unit.parent) return undefined;
      parent = unit.array;
      unit = unit.parent;
    }
    if (step === steps) {
      if (unit.selectionCandidates?.has(unit.graph.slot[parent]))
        return undefined;
      return readDirectGate(unit.drafts[parent].selections[0]);
    }
    parent = unit.graph.parent[parent];
  }
  return undefined;
}
