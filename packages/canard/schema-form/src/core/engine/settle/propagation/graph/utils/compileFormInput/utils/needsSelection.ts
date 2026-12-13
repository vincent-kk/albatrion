import type { EdgeInput } from '../../../../../types/engineContract/formInput';
import type { CompileUnit } from '../../../../types/compileUnit';
import { readUnsupportedGate } from './readUnsupportedGate';

/**
 * Tell whether an address needs selected facts for fragment or alternative candidates.
 * @param unit - The field's compilation graph.
 * @param parent - Its parent occurrence, or -1 for a graph root.
 * @param candidates - The address's structural candidates.
 * @returns True when the address needs more than fixed direct activation.
 */
export function needsSelection(
  unit: CompileUnit,
  parent: number,
  candidates: readonly EdgeInput[],
): boolean {
  if (candidates.length !== 1) return true;
  const { contributions } = candidates[0];
  return (
    contributions.length !== 1 ||
    contributions.some(
      (contribution) =>
        contribution.inFragment ||
        contribution.admissionOnly ||
        contribution.role !== 'declaration' ||
        contribution.declarationContext !== 'conjunction' ||
        contribution.gates.some(
          ({ condition }) => !('expression' in condition),
        ) ||
        (hasSelectedAncestor(unit, parent) &&
          readUnsupportedGate(unit, parent, contribution)),
    )
  );
}

/** Determine whether a selected address can have supplied inherited conditions. */
function hasSelectedAncestor(unit: CompileUnit, parent: number): boolean {
  for (let at = parent; at >= 0; at = unit.graph.parent[at])
    if (unit.selectionCandidates?.has(unit.graph.slot[at])) return true;
  return unit.parent !== null && hasSelectedAncestor(unit.parent, unit.array);
}
