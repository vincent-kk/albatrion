import { find } from '../../../../navigation';
import type { FieldNodeRecord } from '../../../../record';
import type { InstanceId } from '../../../types/address';
import { SettlementRecord } from '../../../utils/modelState/SettlementRecord';
import { readStoredSource } from '../readings/readStoredSource';
import { sameInputEmission } from '../readings/sameInputEmission';

/**
 * Close the emission ledger and compare the current source of each surviving input.
 * @param root - Public root whose runtime owns the open delivery and installed checkpoint
 * @returns A verdict for each surviving emitter, absent when no input emitted
 */
export function compareDeliveryEmissions<Self extends FieldNodeRecord<Self>>(
  root: Self,
): ReadonlyMap<Self, boolean> | undefined {
  const { inputEmissions: emissions, settlementState } = root.runtime;
  root.runtime.inputEmissions = undefined;
  if (!emissions?.length || !(settlementState instanceof SettlementRecord))
    return undefined;
  const { instances, state } = settlementState;
  const published = state.diagnostic ?? state.baseline;
  const last = new Map<InstanceId, unknown>();
  for (const { node, value } of emissions) {
    const instance = instances.get(node);
    if (instance !== undefined) last.set(instance, value);
  }
  const refresh = new Map<Self, boolean>();
  for (const [instance, value] of last) {
    const field = published.fields.get(instance);
    if (!field) continue;
    const node = find(root, field.context.dataPath);
    if (!node || instances.get(node) !== instance) continue;
    const stored = readStoredSource(state, published, instances, node);
    if (stored) refresh.set(node, !sameInputEmission(stored.value, value));
  }
  return refresh;
}
