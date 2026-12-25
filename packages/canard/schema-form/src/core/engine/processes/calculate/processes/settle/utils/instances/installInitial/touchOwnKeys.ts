import { isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { readOwnKeys } from '../../install/readOwnKeys';
import { touchUnownedReaders } from '../../install/touchUnownedReaders';

/**
 * Queue the expressions that read a key a live object shows without a field, before a record that starts it over
 * replaces the one it holds. A name an applied declaration offers is the field's in the new record, also while the
 * field is hidden.
 * @param state - The state; the readers join their queues.
 * @param id - The object, whose stored record is still the former one.
 * @param value - The record about to be stored.
 */
export function touchOwnKeys(state: State, id: number, value: unknown): void {
  if (!state.graph.readsUnowned || !state.live[id]) return;
  const former = state.stored[state.slot[id]];
  const declared = state.template[id].childByKey[state.local[id]];
  const isUnowned = ([name]: [string, unknown]) => {
    const child = declared?.get(name)?.[0];
    return (
      child === undefined ||
      !isReservedName(state, state.instanceMap[id][child])
    );
  };
  touchUnownedReaders(
    state,
    id,
    readOwnKeys(state, id, former),
    isPlainObject(value)
      ? Object.fromEntries(Object.entries(value).filter(isUnowned))
      : undefined,
  );
}
