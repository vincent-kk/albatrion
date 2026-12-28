import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { readPayload } from '../../../../../../structures/state/utils/readings/readPayload';
import { findLayoutTwin } from '../../../../../../structures/state/utils/selections/findLayoutTwin';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { isContainer } from '../../../../../../structures/state/utils/values/isContainer';
import { wasFieldName } from '../../../../utils/install/wasFieldName';
import type { ProposalNode } from '../../../types/proposal';
import { createNode } from './createNode';
import { makeContainer } from './makeContainer';
import { openClosedProperty } from './stepInto/openClosedProperty';

/**
 * Follow one name below a field the wave has not given a whole value. A container that stands is divided into the
 * addresses below it, and so is one the write makes where none stands. A container that no type of the address divides is
 * edited as a whole, and so is one in a row that waits to appear. What stands there, also in such a
 * row, tells whether a decimal name is a key or a position.
 * @param state - The form as the wave found it; a recursive property that is still closed opens, journaled.
 * @param node - A field without a whole value; gains the address below it, or becomes made or whole.
 * @param name - A key or a position.
 * @returns The node of the address, `'missing'` for a position the list does not have, or undefined when the node became
 *   whole.
 */
export function stepInto(
  state: State,
  node: ProposalNode,
  name: string,
): ProposalNode | 'missing' | undefined {
  const known = node.edits.get(name);
  if (known) return known;
  const { id } = node;
  const held =
    node.edit.form === 'made' ? node.edit.container : readHeld(state, id);
  const isRow = isCanonicalArrayIndex(name) && !isPlainObject(held);
  let layout = id;
  if (!(isRow ? isArray(held) : isPlainObject(held)))
    makeContainer(
      state,
      node,
      name,
      node.edit.form === 'stands' && isArray(held),
    );
  else if (node.edit.form === 'stands') {
    layout = findLayout(state, id, held);
    if (layout < 0) node.edit = { form: 'whole', value: held, isEdited: true };
  }
  if (node.edit.form === 'whole') return undefined;
  const container = node.edit.form === 'made' ? node.edit.container : held;
  let next: ProposalNode;
  if (isPlainObject(container))
    next = findNamed(state, layout, name, container);
  // A list the write made has no position.
  else if (node.edit.form === 'made' || Number(name) >= state.members[layout])
    return 'missing';
  else next = findRow(state, layout, name);
  node.edits.set(name, next);
  return next;
}
/**
 * Find the type of an address that divides the container it holds. It need not be the one that shows: a number can hold a
 * list whose rows another type declares.
 * @returns A negative id without such a type, and in a row that waits to appear.
 */
function findLayout(state: State, id: number, held: unknown): number {
  if (!state.live[id]) return -1;
  const layout = findLayoutTwin(state, id, isArray(held) ? ARRAY : OBJECT);
  return layout >= 0 && isArray(held) && !state.items[layout] ? -1 : layout;
}
/** Read the container a field holds, also in a row that has its value and appears with the next layout step. */
function readHeld(state: State, id: number): unknown {
  const parent = state.parent[id];
  const slot = state.slot[id];
  let held: unknown;
  if (state.live[id]) held = state.stored[slot];
  else if (state.kind[parent] === ARRAY && state.live[parent])
    held = readPayload(state, slot);
  return isContainer(held) ? held : undefined;
}
/**
 * Find who has a name of an object: the field that a declaration in effect as the wave starts puts there, shown or hidden,
 * or the object. A piece that applies later in the wave does not take the name. A closed recursive property has no field to
 * ask before it opens.
 */
function findNamed(
  state: State,
  id: number,
  name: string,
  source: Readonly<Record<string, unknown>>,
): ProposalNode {
  openClosedProperty(state, id);
  const local =
    state.contentTemplate[id].childByKey[state.contentLocal[id]]!.get(
      name,
    )?.[0];
  const first = local === undefined ? -1 : state.contentMap[id][local];
  if (first < 0 || !wasFieldName(state, first))
    return createNode('container', id, name, getOwnProperty(source, name));
  const live = findLiveChild(state, id, name);
  return createNode('field', live < 0 ? first : live);
}
/** Find who has a position of a list by the same rule: the field of the row, or the list. */
function findRow(state: State, id: number, name: string): ProposalNode {
  const row = resolveLiveItem(state, state.items[id]![Number(name)]);
  return wasFieldName(state, row)
    ? createNode('field', row)
    : createNode('container', id, name, state.ownRows[state.slot[row]]);
}
