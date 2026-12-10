import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { verifyTrace } from '../../../../../utils/trace/verifyTrace';
import type { ChildTraceParent } from './childTraces';
import { childTraces } from './childTraces';

/**
 * Decide whether a field projected while collecting equations is still the projection under this
 * parent and these registers: its parent reads and every subtree field's register reads are unchanged.
 * @param state - Current registers
 * @param field - Kept projection whose trace was recorded by `projectField`
 * @param parent - The owner that reopens the field
 * @returns False when a field of the subtree has no trace or one of its reads differs
 */
export function isChildTraceCurrent(
  state: ProjectionState,
  field: ProjectedField,
  parent: ChildTraceParent,
): boolean {
  const trace = childTraces.get(field);
  return !!trace && verifyTrace(trace.parent, trace.readParent(parent)) && areRegistersCurrent(state, field);
}

/** Check the register reads of a field and of its descendants. */
function areRegistersCurrent(state: ProjectionState, field: ProjectedField): boolean {
  const trace = childTraces.get(field);
  return !!trace && verifyTrace(trace.registers, trace.readRegisters(state)) &&
    field.children.every((child) => areRegistersCurrent(state, child));
}
