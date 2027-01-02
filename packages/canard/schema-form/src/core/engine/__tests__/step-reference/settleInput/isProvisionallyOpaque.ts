import type { Projection } from '../project';
import type { Field } from '../types';

/**
 * Test whether an existing branch ancestor is only provisionally terminal.
 * @param field - Descendant whose committed baseline may still be needed.
 * @param projection - Complete working solution before the commit choice.
 * @returns Whether the working opacity can be reversed during this operation.
 */
export function isProvisionallyOpaque(
  field: Field,
  projection: Projection,
): boolean {
  for (let owner = field.parent; owner; owner = owner.parent) {
    const { slot } = owner;
    if (
      projection.bySlot.get(slot.id)?.strategy === 'terminal' &&
      projection.terminalSources.has(slot.id)
    )
      return true;
  }
  return false;
}
