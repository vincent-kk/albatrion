import type { FieldReading } from '../../../types/solvedState';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import type { InputScreenMember } from '../../types/inputScreen';

/**
 * Retain the inverse binding and value-change fact for a preceding live field.
 * @param member - Observations of this publication member
 * @param before - The field at the preceding endpoint
 * @param after - The same lifetime at this endpoint, if it survived
 */
export function recordInputScreenField(
  member: InputScreenMember,
  before: FieldReading,
  after: FieldReading | undefined,
): void {
  if (before === after) return;
  const { instance, path, template, slot, parent } = before;
  if (
    !after ||
    before.context.dataPath !== after.context.dataPath ||
    template !== after.template ||
    slot !== after.slot ||
    parent !== after.parent
  )
    member.previousFields.set(instance, { path, template, slot, parent });
  if (
    after &&
    before.value !== after.value &&
    !sameModelValue(before.value, after.value)
  )
    member.changedValues.add(instance);
}
