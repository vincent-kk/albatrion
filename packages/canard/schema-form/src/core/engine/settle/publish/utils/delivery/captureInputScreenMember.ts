import type { InstanceId } from '../../../types/address';
import type { SettlementOutcome } from '../../../types/operation';
import type {
  FieldReading,
  PublishedReadings,
} from '../../../types/solvedState';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import type {
  InputScreenMember,
  InputSourceBinding,
} from '../../types/inputScreen';

/**
 * Keep changed value identities and inverse bindings without retaining solved endpoints.
 * @param previous - Frozen readings before this member.
 * @param published - Frozen readings selected by this member.
 * @param effects - Address scopes and inverse raw edits selected by the operation.
 * @returns The compact member observations for the chain's input comparison.
 */
export function captureInputScreenMember(
  previous: PublishedReadings,
  published: PublishedReadings,
  effects: NonNullable<
    Extract<SettlementOutcome, { kind: 'settled' }>['memberEffects']
  >,
): InputScreenMember {
  const previousFields = new Map<InstanceId, InputSourceBinding | undefined>();
  const changedValues = new Set<InstanceId>();
  if (previous !== published) {
    for (const [instance, before] of previous.fields) {
      const after = published.fields.get(instance);
      if (!after || hasChangedBinding(before, after)) {
        const { path, template, slot, parent } = before;
        previousFields.set(instance, { path, template, slot, parent });
      }
      if (
        after &&
        before.value !== after.value &&
        !sameModelValue(before.value, after.value)
      )
        changedValues.add(instance);
    }
    for (const instance of published.fields.keys())
      if (!previous.fields.has(instance))
        previousFields.set(instance, undefined);
  }
  return {
    addressedWrites: effects.addressedWrites,
    previousSources: effects.previousSources,
    previousFields,
    changedValues,
  };
}

/**
 * Detect position, active template or source binding changes without reading a value.
 * @param before - Field before this member.
 * @param after - Same field lifetime after the member.
 * @returns Whether raw lookup requires the preceding binding.
 */
function hasChangedBinding(before: FieldReading, after: FieldReading): boolean {
  return (
    before.context.dataPath !== after.context.dataPath ||
    before.template !== after.template ||
    before.slot !== after.slot ||
    before.parent !== after.parent
  );
}
