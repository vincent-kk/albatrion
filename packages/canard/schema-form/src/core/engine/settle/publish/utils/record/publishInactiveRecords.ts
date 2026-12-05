import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { isDescendantPath, joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../record';
import { resolveStorageTargets } from '../../../../utils/paths/resolveStorageTargets';
import type { InstanceId } from '../../../types/address';
import type { SettlementState } from '../../../types/settlementState';
import type { PublishedReadings } from '../../../types/solvedState';
import { findInactiveSourceOwner } from './findInactiveSourceOwner';
import { readInactiveSourceValue } from './readInactiveSourceValue';
import { reuseInactiveEntry } from './reuseInactiveEntry';
import type { InactiveEntry } from './reuseInactiveEntry';
import { reuseInactiveList } from './reuseInactiveList';

/** Last published entries by source slot, scoped to one mounted form. */
const previousEntriesByForm = new WeakMap<
  SettlementState,
  ReadonlyMap<string, InactiveEntry>
>();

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
  const entriesByOwner = new Map<Self, Map<string, InactiveEntry>>();
  const previous = previousEntriesByForm.get(state);
  const next = new Map<string, InactiveEntry>();
  for (const [instance, field] of published.fields) {
    const node = records.get(instance);
    if (node && field.slot !== undefined) live.set(field.slot, node);
  }
  const occupied = new Set([...live.values()].map((node) => node.path));
  for (const source of state.sources.values()) {
    if (source.parentSlot === undefined || live.has(source.slot)) continue;
    const host = findInactiveSourceOwner(
      state.sources,
      live,
      occupied,
      source,
      published,
    );
    if (!host) continue;
    const template = state.blueprint.nodes[source.template];
    const value = readInactiveSourceValue(state, template, source);
    if (value === undefined) continue;
    const path = joinPointer(source.path.map(String));
    const lastEntry = previous?.get(source.slot);
    const previousEntry = lastEntry?.path === path ? lastEntry : undefined;
    // A retained source can be masked by an active path or an earlier source.
    if (previousEntry) next.set(source.slot, previousEntry);
    if (occupied.has(path)) continue;
    let entry: InactiveEntry | undefined;
    for (let owner: Self | null = host; owner; owner = owner.__parent__) {
      let entries = entriesByOwner.get(owner);
      if (!entries) entriesByOwner.set(owner, (entries = new Map()));
      if (!entries.has(path)) {
        entry ??= reuseInactiveEntry(previousEntry, path, value);
        entries.set(path, entry);
      }
    }
    if (entry) next.set(source.slot, entry);
  }
  const groups: Self[] = [];
  for (const node of records.values()) {
    if (node.behavior.type === 'virtual' && node.__parent__) groups.push(node);
    else {
      const entries = entriesByOwner.get(node);
      publishInactiveList(node, entries ? [...entries.values()] : EMPTY_ARRAY);
    }
  }
  for (const group of groups) {
    const targets = resolveStorageTargets(group) ?? EMPTY_ARRAY;
    const entries = (group.__parent__?.__inactiveValues__ ?? EMPTY_ARRAY).filter(
      ({ path }) =>
        targets.some(
          (target) => path === target.path || isDescendantPath(path, target.path),
        ),
    );
    publishInactiveList(group, entries);
  }
  if (next.size) previousEntriesByForm.set(state, next);
  else previousEntriesByForm.delete(state);
}

/**
 * Install a record's next list unless it is the list the record already publishes.
 * @param node - Live record
 * @param entries - Frozen entries in listing order
 */
function publishInactiveList<Self extends FieldNodeRecord<Self>>(
  node: Self,
  entries: readonly InactiveEntry[],
): void {
  const next = reuseInactiveList(node.__inactiveValues__, entries);
  if (next !== node.__inactiveValues__) node.__inactiveValues__ = next;
}
