import type { State } from '../../../../../../structures/state/types/state';
import { activate } from '../../../../utils/instances/activate';
import { instantiateItem } from '../../../../utils/instances/instantiateItem';
import { readDepartureGate } from './readDepartureGate';
import { installReached } from './installNewMember/installReached';

/**
 * Add a replacement-created member with no reset original, judged as empty in the preceding commit.
 * @param state - The core state before departure publishes its result.
 * @param array - The array whose replacement supplies this position.
 * @param index - The newly occupied index.
 * @param portion - Its replacement portion.
 * @param readGate - The outer empty member decision reader for a nested position, if any.
 * @returns The new member root.
 */
export function installNewMember(state: State, array: number, index: number, portion: unknown, readGate?: (id: number) => unknown): number {
  const map = instantiateItem(state, array, index);
  const item = map[0];
  const decisions = new Map<number, unknown>();
  installReached(state, item, portion, readGate ?? ((id) => readDepartureGate(state, item, id, decisions)), true, installNewMember);
  activate(state, state.template[item], map);
  return item;
}
