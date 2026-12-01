import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { isDescendantPath, joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../record';
import { resolveStorageTargets } from '../../../../utils/paths/resolveStorageTargets';
import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import type { PublishedReadings } from '../../../types/solvedState';
import { createInactiveEntries } from './createInactiveEntries';
import { findInactiveSourceOwner } from './findInactiveSourceOwner';
import { readInactiveSourceValue } from './readInactiveSourceValue';
import { reuseInactiveList } from './reuseInactiveList';

/**
 * Project retained sources at inactive bindings to their live owning records as `inactiveValues`.
 * A virtual group record lists the entries of its host that lie at or below its members' storage addresses.
 * @param state - Read-only committed source installation and prior baseline
 * @param published - The live bindings of this endpoint
 * @param records - Public records indexed by current instance
 * @returns Nothing; each record's list is replaced only when an entry changed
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
    const host = findInactiveSourceOwner(state.blueprint, state.sources, live, source);
    if (!host) continue;
    const template = state.blueprint.nodes[source.template];
    const value = readInactiveSourceValue(state, template, source);
    if (value === undefined) continue;
    const path = joinPointer(source.path.map(String));
    if (occupied.has(path)) continue;
    for (let owner: Self | null = host; owner; owner = owner.__parent__) {
      let entries = values.get(owner);
      if (!entries) values.set(owner, (entries = new Map()));
      if (!entries.has(path)) entries.set(path, value);
    }
  }
  const groups: Self[] = [];
  for (const node of records.values()) {
    if (node.behavior.type === 'virtual' && node.__parent__) groups.push(node);
    else publishInactiveList(node, createInactiveEntries(node.__inactiveValues__, values.get(node) ?? new Map()));
  }
  for (const group of groups) {
    const targets = resolveStorageTargets(group) ?? EMPTY_ARRAY;
    const entries = (group.__parent__?.__inactiveValues__ ?? EMPTY_ARRAY).filter(({ path }) =>
      targets.some((target) => path === target.path || isDescendantPath(path, target.path)),
    );
    publishInactiveList(group, entries);
  }
}

/**
 * Install a record's next list unless it is the list the record already publishes.
 * @param node - Live record
 * @param entries - Frozen entries in listing order
 */
function publishInactiveList<Self extends FieldNodeRecord<Self>>(
  node: Self,
  entries: readonly { readonly path: string; readonly value: unknown }[],
): void {
  const next = reuseInactiveList(node.__inactiveValues__, entries);
  if (next !== node.__inactiveValues__) node.__inactiveValues__ = next;
}
