import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { CONDITION_EXPRESSION_KEY } from '../../../constants/gateCondition';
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
        contribution.role !== DECLARATION_ROLE_DECLARATION ||
        contribution.declarationContext !== DECLARATION_CONTEXT_CONJUNCTION ||
        contribution.gates.some(
          ({ condition }) => !(CONDITION_EXPRESSION_KEY in condition),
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
