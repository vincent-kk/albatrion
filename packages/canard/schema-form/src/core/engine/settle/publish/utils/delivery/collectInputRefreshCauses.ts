import type { FieldNodeInputLifetime } from '../../../../record';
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
 * @returns Touched candidates and their sole input lifetime, or null if any cause is foreign.
 */
export function collectInputRefreshCauses(
  state: SettlementState,
  finalFields: ReadonlyMap<InstanceId, InputSourceBinding>,
  members: readonly InputScreenMember[],
  candidates: Iterable<InstanceId>,
): ReadonlyMap<InstanceId, FieldNodeInputLifetime | null> {
  const pending = new Set(candidates);
  const causes = new Map<InstanceId, FieldNodeInputLifetime | null>();
  const sources = new StoreOverlay(state.sources);
  const fields = new StoreOverlay(finalFields);
  for (let index = members.length - 1; index >= 0 && pending.size; index--) {
    const {
      previousFields,
      previousSources,
      changedValues,
      addressedWrites,
      emitter,
      foreignReactionWrites,
    } = members[index];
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
        const cause =
          emitter?.instance === instance &&
          !addressesInputField(state.blueprint, end, foreignReactionWrites)
            ? emitter.lifetime
            : null;
        const later = causes.get(instance);
        const combined = later === undefined || later === cause ? cause : null;
        causes.set(instance, combined);
        if (combined === null) pending.delete(instance);
      }
    }
    earlierSources.flush((slot, source, extent) => sources.set(slot, source, extent));
    earlierFields.flush((instance, field) => fields.set(instance, field));
  }
  return causes;
}
