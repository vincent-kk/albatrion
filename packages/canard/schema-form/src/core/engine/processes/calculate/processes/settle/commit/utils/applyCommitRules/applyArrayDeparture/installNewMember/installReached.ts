import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, removeUndefined } from '@winglet/common-utils/object';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../../../../structures/state/constants/copyRemoveUndefinedOptions';
import { EMPTY_LIST } from '../../../../../../../structures/state/constants/empty';
import { ARRAY, OBJECT } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { setStored } from '../../../../../utils/cells/setStored';
import { createItem } from '../../../../../utils/instances/createItem';
import { installInitial } from '../../../../../utils/instances/installInitial';
import { setMembers } from '../../../../../utils/instances/setMembers';
import { readPrefixLength } from '../../../../../../../structures/state/utils/readings/readPrefixLength';
import { isEligible } from '../../../../../utils/presence/isEligible';

type InstallMember = (state: State, array: number, index: number, portion: unknown, readGate: (id: number) => unknown) => number;

/**
 * Install a reached field in a newly supplied member using its departure policy.
 * @param state - The state with the preceding publications and the new member.
 * @param id - The field to judge in its hypothetical empty member.
 * @param portion - The relative portion supplied by the enclosing departure.
 * @param readGate - The decisions with the new member inputs absent.
 * @param atItem - Whether this field is a new position receiving its own supplied portion.
 * @param installMember - The allocator for a reached array, which activates each new member after installation.
 */
export function installReached(state: State, id: number, portion: unknown, readGate: (id: number) => unknown, atItem: boolean, installMember: InstallMember): void {
  const template = state.template[id];
  const local = state.local[id];
  if (!isEligible(state, template, local, state.instanceMap[id], readGate)) {
    installInitial(state, id, undefined, false);
    return;
  }
  const unset = template.unset[local];
  const source = atItem ? portion : unset === true ? undefined
    : template.hasInactiveValue[local] ? template.inactiveValue[local]
    : unset === false ? undefined : portion;
  setStored(state, state.slot[id], removeUndefined(source, COPY_REMOVE_UNDEFINED_OPTIONS));
  if (state.kind[id] === OBJECT) {
    const fields = state.instanceMap[id];
    const record = isPlainObject(source) ? source : undefined;
    for (const child of template.children[local])
      installReached(state, fields[child], record && getOwnProperty(record, template.key[child]), readGate, false, installMember);
  } else if (state.kind[id] === ARRAY) {
    const items = state.items[id]!;
    const data = isArray(source) ? source : EMPTY_LIST;
    setMembers(state, id, data.length);
    for (let index = 0; index < data.length; index++)
      items.push(installMember(state, id, index, data[index], readGate));
    const prefix = readPrefixLength(state, id);
    for (let index = data.length; index < prefix; index++)
      items.push(createItem(state, id, undefined, undefined, index));
  }
}
