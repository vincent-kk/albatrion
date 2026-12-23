import type { FormReading } from '../../types/formReading';

/**
 * Tell whether a condition is one a field states for itself, so that it holds wherever the field shows.
 * @param state - The form; read only.
 * @param id - The field.
 * @param gate - The occurrence of the condition.
 * @returns Whether it is the field's own `active`, or one some declaration of the field adds.
 */
export function isOwnCondition(
  state: FormReading,
  id: number,
  gate: number,
): boolean {
  const instance = state.instanceMap[id];
  const own = state.template[id].ownGate[state.local[id]];
  if (own >= 0 && instance[own] === gate) return true;
  const stated = state.selectionAt[id]?.contributions ?? [];
  return stated.some(({ conditions }) =>
    conditions.some(
      (condition) => instance[condition.gate.occurrence] === gate,
    ),
  );
}
