import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import type {
  InputScreenMember,
  InputSourceBinding,
} from '../../types/inputScreen';
import { readStoredSource } from '../readings/readStoredSource';
import { sameInputEmission } from '../readings/sameInputEmission';
import { addressesInputField } from './addressesInputField';

/**
 * Follow the candidates through each member's positions and installed values.
 * @param state - Final source installation, used as the base for inverse member edits.
 * @param finalFields - Final field bindings for the same checkpoint.
 * @param members - Completed members in caller order.
 * @param candidates - Surviving input lifetimes with an emission to examine.
 * @returns Candidates touched by an explicit address or a changed reading.
 */
export function collectTouchedInputFields(
  state: SettlementState,
  finalFields: ReadonlyMap<InstanceId, InputSourceBinding>,
  members: readonly InputScreenMember[],
  candidates: Iterable<InstanceId>,
): ReadonlySet<InstanceId> {
  const pending = new Set(candidates);
  const touched = new Set<InstanceId>();
  const sources = new StoreOverlay(state.sources);
  const fields = new StoreOverlay(finalFields);
  for (let index = members.length - 1; index >= 0 && pending.size; index--) {
    const { previousFields, previousSources, changedValues, addressedWrites } =
      members[index];
    const earlierSources = new StoreOverlay(sources);
    const earlierFields = new StoreOverlay(fields);
    for (const [slot, source] of previousSources ?? [])
      earlierSources.set(slot, source);
    for (const [instance, binding] of previousFields)
      earlierFields.set(instance, binding);
    for (const instance of pending) {
      const end = fields.get(instance);
      if (!end) continue;
      const start = earlierFields.get(instance);
      if (
        !start ||
        changedValues.has(instance) ||
        addressesInputField(state.blueprint, end, addressedWrites) ||
        ((previousSources?.size || previousFields.size) &&
          !sameInputEmission(
            readStoredSource(
              state.blueprint,
              earlierSources,
              earlierFields,
              start,
            ),
            readStoredSource(state.blueprint, sources, fields, end),
          ))
      ) {
        pending.delete(instance);
        touched.add(instance);
      }
    }
    earlierSources.flush((slot, source) => sources.set(slot, source));
    earlierFields.flush((instance, field) => fields.set(instance, field));
  }
  return touched;
}
