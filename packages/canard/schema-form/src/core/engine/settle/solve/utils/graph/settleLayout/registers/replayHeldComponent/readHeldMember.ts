import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { findProjectedField } from '../../../../projection/findProjectedField';
import { hasOpaqueAncestor } from '../../../../projection/hasOpaqueAncestor';
import { matchesHeldCompoundValue } from '../../../../projection/compoundValue/matchesHeldCompoundValue';
import { evaluateCondition } from '../../../../selection/evaluateCondition';
import { readEquationInputs } from '../../../readEquationInputs';
import type { RegisterEvidence } from '../readCheckpointComponent';
import { readHeldCertificate } from '../readHeldCertificate';

/**
 * Prove one member's result and read its canonical charge tuple.
 * @param state - Current projection inputs and already reached registers
 * @param register - Matching row cell and occurrence
 * @param root - Projection left by prior members
 * @returns Canonical inputs when the successful result still applies
 */
export function readHeldMember(
  state: ProjectionState,
  register: RegisterEvidence,
  root: ProjectedField,
): readonly unknown[] | undefined {
  if (register.kind === 'gate') {
    const { member, cell } = register;
    if (member.targets.size && [...member.targets].every((target) => hasOpaqueAncestor(root, target)))
      return undefined;
    const outcome = evaluateCondition(state, member.rule, root, cell, true);
    return outcome?.proof ? readEquationInputs(state, member, root) : undefined;
  }
  const { member, cell } = register;
  const { value } = cell.value;
  if (value !== null && (typeof value === 'object' || typeof value === 'function') &&
    (!cell.heldValueProof || !matchesHeldCompoundValue(value, cell.heldValueProof)))
    return undefined;
  const field = findProjectedField(root, member.rule.pointer);
  if (field?.strategy !== 'terminal' || field.isClosing) return undefined;
  return readHeldCertificate(state, member, root, cell);
}
