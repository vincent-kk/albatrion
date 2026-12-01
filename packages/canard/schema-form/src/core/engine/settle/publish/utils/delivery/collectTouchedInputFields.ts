import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { readStoredSource } from '../readings/readStoredSource';
import { sameInputEmission } from '../readings/sameInputEmission';
import { addressesInputField } from './addressesInputField';
import type { InputScreenMember } from './inputScreenMembers';

/**
 * Follow the candidates through each member's positions and installed values.
 * @param state - Final source installation, used as the base for inverse member edits.
 * @param members - Completed members in caller order.
 * @param candidates - Surviving input lifetimes with an emission to examine.
 * @returns Candidates touched by an explicit address or a changed reading.
 */
export function collectTouchedInputFields(
  state: SettlementState,
  members: readonly InputScreenMember[],
  candidates: Iterable<InstanceId>,
): ReadonlySet<InstanceId> {
  const pending = new Set(candidates);
  const touched = new Set<InstanceId>();
  const sources = new StoreOverlay(state.sources);
  for (let index = members.length - 1; index >= 0 && pending.size; index--) {
    const { previous, published, effects } = members[index];
    const before = new StoreOverlay(sources);
    for (const [slot, source] of effects.previousSources ?? [])
      before.set(slot, source);
    for (const instance of pending) {
      const end = published.fields.get(instance);
      if (!end) continue;
      const start = previous.fields.get(instance);
      if (
        !start ||
        addressesInputField(state.blueprint, end, effects.addressedWrites) ||
        !sameModelValue(start.value, end.value) ||
        (effects.previousSources?.size &&
          !sameInputEmission(
            readStoredSource(state.blueprint, before, previous, start),
            readStoredSource(state.blueprint, sources, published, end),
          ))
      ) {
        pending.delete(instance);
        touched.add(instance);
      }
    }
    for (const [slot, source] of effects.previousSources ?? [])
      sources.set(slot, source);
  }
  return touched;
}
