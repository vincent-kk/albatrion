import type { BlueprintChildEntry } from '../../../../blueprint';
import type { FieldNodeRecord, InactiveSlotOverlay } from '../../../../record';
import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import type { PublishedReadings } from '../../../types/solvedState';
import { recordBinding } from './recordBinding';
import { recordSlotOverlay } from './recordSlotOverlay';

/**
 * Expose kept bindings through the node record's inactive read channels.
 * @param state - Committed slot store
 * @param published - Live fields for this boundary
 * @param records - Corresponding public records, indexed by lifetime
 */
export function publishInactiveRecords<Self extends FieldNodeRecord<Self>>(
  state: SettlementState,
  published: PublishedReadings,
  records: ReadonlyMap<InstanceId, Self>,
): void {
  const live = new Map<string, Self>();
  const overlays = new Map<
    Self,
    Map<BlueprintChildEntry, InactiveSlotOverlay>
  >();
  for (const [instance, field] of published.fields) {
    const node = records.get(instance);
    if (node && field.slot !== undefined) live.set(field.slot, node);
  }
  for (const source of state.sources.values()) {
    const { slot, parentSlot, path } = source;
    if (parentSlot === undefined || live.has(slot)) continue;
    const host = live.get(parentSlot);
    if (!host) continue;
    const binding = recordBinding(host, { slot, path }, state);
    if (!binding) continue;
    const overlay = recordSlotOverlay(state, source, binding.node);
    if (!overlay) continue;
    let entries = overlays.get(host);
    if (!entries) overlays.set(host, (entries = new Map()));
    entries.set(binding, overlay);
  }
  for (const node of records.values()) {
    if (
      node.__inactiveSlots__ ||
      node.__inactiveSlotOverlays__ ||
      overlays.has(node)
    ) {
      node.__inactiveSlots__ = undefined;
      node.__inactiveSlotOverlays__ = overlays.get(node);
      (node.runtime.slotDirtyHosts ??= new Set()).add(node);
    }
  }
}
