import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import type { FieldNodeRecord } from '../../../../../../../../structures/record';
import { childLookupSnapshots } from '../childLookupSnapshots';
import type { ChildLookupSnapshot, ChildLookupState } from '../childLookupSnapshots';

/**
 * Install the lookup's lazy publication on a continuing record.
 * @param node - The record moving from its full lookup to incremental publication.
 * @param handler - The snapshot view's ordinary name and key-order operations.
 * @returns The owner of its next lookup. A full publication clears its incremental draft.
 */
export function installChildLookup<Self extends FieldNodeRecord<Self>>(
  node: Self, handler: ProxyHandler<ChildLookupSnapshot & { virtual: boolean }>,
): ChildLookupState<Self> {
  const state: ChildLookupState<Self> = { snapshot: undefined, lookup: undefined };
  Object.defineProperty(node, '__childrenByName__', {
    configurable: true,
    enumerable: true,
    get() {
      if (state.lookup !== undefined) return state.lookup;
      const snapshot = state.snapshot!;
      const target = { __proto__: null, positions: snapshot.positions, values: snapshot.values, keys: snapshot.keys, virtual: node.behavior.type === NODE_TYPE_VIRTUAL };
      return state.lookup = new Proxy(target, handler);
    },
    set(value: object | null) {
      state.snapshot = undefined;
      state.lookup = value;
    },
  });
  childLookupSnapshots.set(node, state);
  return state;
}
