import type { Form } from '../../../../../../structures/state/types/form';
import { activate } from '../../../../utils/instances/activate';
import { instantiateItem } from '../../../../utils/instances/instantiateItem';
import { readDepartureGate } from './readDepartureGate';
import { installReached } from './installNewMember/installReached';

/**
 * Add a replacement-created member with no reset original, judged as empty in the preceding commit.
 * @param form - The core form before departure publishes its result.
 * @param array - The array whose replacement supplies this position.
 * @param index - The newly occupied index.
 * @param portion - Its replacement portion.
 * @param readGate - The outer empty member decision reader for a nested position, if any.
 * @returns The new member root.
 */
export function installNewMember(form: Form, array: number, index: number, portion: unknown, readGate?: (id: number) => unknown): number {
  const map = instantiateItem(form, array, index);
  const item = map[0];
  const decisions = new Map<number, unknown>();
  installReached(form, item, portion, readGate ?? ((id) => readDepartureGate(form, item, id, decisions)), true, installNewMember);
  activate(form, form.template[item], map);
  return item;
}
