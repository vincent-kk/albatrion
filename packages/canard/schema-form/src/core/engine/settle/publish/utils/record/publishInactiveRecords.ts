import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../record';
import { sameValue } from '../../../../utils/compute/sameValue';
import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import type { PublishedReadings } from '../../../types/solvedState';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { findInactiveSourceOwner } from './findInactiveSourceOwner';

/**
 * Project retained sources at inactive bindings to their live owning records.
 * @param state - Read-only committed source installation and prior baseline.
 * @param published - The live bindings of this endpoint.
 * @param records - Public records indexed by current instance.
 */
export function publishInactiveRecords<Self extends FieldNodeRecord<Self>>(
  state: SettlementState,
  published: PublishedReadings,
  records: ReadonlyMap<InstanceId, Self>,
): void {
  const live = new Map<string, Self>();
  const values = new Map<Self, Map<string, unknown>>();
  for (const [instance, field] of published.fields) {
    const node = records.get(instance);
    if (node && field.slot !== undefined) live.set(field.slot, node);
  }
  const occupied = new Set([...live.values()].map((node) => node.path));
  for (const source of state.sources.values()) {
    if (source.parentSlot === undefined || live.has(source.slot)) continue;
    const host = findInactiveSourceOwner(state.sources, live, source.parentSlot);
    if (!host) continue;
    const template = state.blueprint.nodes[source.template];
    const value = source.rawContainer === 'array'
      ? readInstalledSource(state.sources, state.baseline, template, source)
      : source.value;
    if (value === undefined) continue;
    const path = joinPointer(source.path.map(String));
    if (occupied.has(path)) continue;
    for (let owner: Self | null = host; owner; owner = owner.__parent__) {
      let entries = values.get(owner);
      if (!entries) values.set(owner, entries = new Map());
      if (!entries.has(path)) entries.set(path, value);
    }
  }
  for (const node of records.values()) {
    const entries = values.get(node);
    const next = entries ? [...entries].map(([path, value]) => ({ path, value })) : EMPTY_ARRAY;
    if (!sameValue(node.__inactiveValues__, next)) node.__inactiveValues__ = Object.freeze(next);
  }
}
