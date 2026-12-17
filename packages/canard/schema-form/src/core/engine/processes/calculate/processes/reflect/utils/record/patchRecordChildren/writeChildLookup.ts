import type { ChildLookupSnapshot } from './childLookupSnapshots';

/**
 * Edit one name of a private value vector, reserving a stable position for an entering name.
 * @param snapshot - Draft produced by copying the previous vector.
 * @param name - Name changed by the new lifetime.
 * @param value - Record to publish, or undefined for a removed name.
 */
export function writeChildLookup<Self>(snapshot: ChildLookupSnapshot<Self>, name: string, value: Self): void {
  let position = snapshot.positions.get(name);
  if (position === undefined) {
    position = snapshot.positions.size;
    snapshot.positions.set(name, position);
  }
  snapshot.values[position] = value;
}
