import type { FieldNodeRecord } from '../../../../../../../structures/record';

import { childLookupSnapshots } from './childLookupSnapshots';
import type { ChildLookupSnapshot } from './childLookupSnapshots';
import { installChildLookup } from './updateLookupOrder/installChildLookup';

/** Engine access sees a null-prototype lookup with snapshot-backed own properties. */
const lookupHandler: ProxyHandler<ChildLookupSnapshot & { virtual: boolean }> = {
  get: (target, key) => read(target, key),
  has: (target, key) => read(target, key) !== undefined,
  ownKeys: (target) => listOwnKeys(target.keys, target.virtual),
  getOwnPropertyDescriptor: (target, key) => {
    const value = read(target, key);
    return value === undefined ? undefined : { value, configurable: true, enumerable: true, writable: true };
  },
};

/**
 * Publish the edited lookup without changing the previously published key order.
 * @param node - Parent still holding the previous name index.
 * @param snapshot - Independent value vector containing this operation's edits.
 */
export function updateLookupOrder<Self extends FieldNodeRecord<Self>>(node: Self, snapshot: ChildLookupSnapshot<NoInfer<Self>>): void {
  const state = childLookupSnapshots.get(node) ?? installChildLookup(node, lookupHandler);
  state.snapshot = snapshot;
  state.lookup = undefined;
}

/** Return the published value at a name, including when the position is absent in this snapshot. */
function read(snapshot: ChildLookupSnapshot, key: PropertyKey): unknown {
  const position = typeof key === 'string' ? snapshot.positions.get(key) : undefined;
  return position === undefined ? undefined : snapshot.values[position];
}

/** The map follows own-key ordering even for virtual nodes, whose public children keep authored order. */
function listOwnKeys(names: string[], virtual: boolean): string[] {
  if (!virtual) return names;
  const ordered = Object.create(null);
  for (const name of names) ordered[name] = true;
  return Object.keys(ordered);
}
