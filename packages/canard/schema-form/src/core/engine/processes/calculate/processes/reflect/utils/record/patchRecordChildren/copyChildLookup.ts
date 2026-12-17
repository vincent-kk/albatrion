import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { childLookupSnapshots } from './childLookupSnapshots';
import type { ChildLookupSnapshot } from './childLookupSnapshots';

/**
 * Fork the published vectors before editing. An unobserved draft has no readers.
 * @param node - Parent record whose current lookup will be patched.
 * @param children - The previous full layout, used to initialize positions once.
 * @returns An independent value vector including the previous members.
 */
export function copyChildLookup<Self extends FieldNodeRecord<Self>>(node: Self, children: readonly Self[]): ChildLookupSnapshot<Self> {
  const state = childLookupSnapshots.get(node);
  const snapshot = state?.snapshot;
  if (snapshot) return state.lookup === undefined ? snapshot : { positions: snapshot.positions, values: snapshot.values.slice(), keys: snapshot.keys.slice() };
  const positions = new Map<string, number>();
  const values = [...children];
  const keys = new Array<string>(values.length);
  for (let valueIndex = 0; valueIndex < values.length; valueIndex++) {
    const key = keys[valueIndex] = values[valueIndex].name;
    positions.set(key, valueIndex);
  }
  return { positions, values, keys };
}
