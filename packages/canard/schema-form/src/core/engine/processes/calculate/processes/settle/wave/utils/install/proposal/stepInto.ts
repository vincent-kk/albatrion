import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { closesFields } from '../../../../../../structures/state/utils/readings/closesFields';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { isContainer } from '../../../../../../structures/state/utils/values/isContainer';
import { wasFieldName } from '../../../../utils/install/wasFieldName';
import type { ProposalNode } from '../../../types/proposal';
import { createNode } from './createNode';
import { findNamedField } from './findNamedField';
import { makeContainer } from './makeContainer';
import { openClosedProperty } from './stepInto/openClosedProperty';

/**
 * Take one step below a field the wave has not given a whole value. A container that stands is divided into the
 * addresses below it, and so is one the write makes where none stands. A list without rows of its own is edited as a whole,
 * and so is a container in a row that waits to appear.
 * @param state - The form as the wave found it; a recursive property that is still closed opens, journaled.
 * @param node - A field without a whole value; gains the address below it, or becomes made or whole.
 * @param step - A key or a position.
 * @returns The node of the address, `'missing'` for a position the list does not have, or undefined when the node became
 *   whole.
 */
export function stepInto(
  state: State,
  node: ProposalNode,
  step: string | number,
): ProposalNode | 'missing' | undefined {
  const name = String(step);
  const known = node.edits.get(name);
  if (known) return known;
  const { id } = node;
  const held =
    node.edit.form === 'made' ? node.edit.container : readHeld(state, id);
  const isRow = typeof step === 'number';
  if (!(isRow ? isArray(held) : isPlainObject(held)))
    makeContainer(
      state,
      node,
      isRow,
      node.edit.form === 'stands' && isArray(held),
    );
  else if (node.edit.form === 'stands' && !isDivided(state, id))
    node.edit = { form: 'whole', value: held, isEdited: true };
  if (node.edit.form === 'whole') return undefined;
  const container = node.edit.form === 'made' ? node.edit.container : held;
  let next: ProposalNode;
  if (isPlainObject(container)) next = findNamed(state, id, name, container);
  // A list the write made has no position.
  else if (!isRow || node.edit.form === 'made' || step >= state.members[id])
    return 'missing';
  else next = findRow(state, id, name);
  node.edits.set(name, next);
  return next;
}
/**
 * Tell whether the fields of the form divide what a field holds. A row that waits to appear has no fields in effect, a leaf has
 * none at all, and neither shows any while the field shows a value whole (`closesFields`).
 */
const isDivided = (state: State, id: number): boolean =>
  state.live[id] &&
  (state.kind[id] === OBJECT || state.items[id] !== undefined) &&
  !closesFields(state, id);
/**
 * Read the container a field holds, also in a row that has its value and appears with the next layout step. A value the list
 * shows there itself is not the field's.
 */
function readHeld(state: State, id: number): unknown {
  const parent = state.parent[id];
  const hasValue =
    state.live[id] || (state.kind[parent] === ARRAY && state.live[parent]);
  const held = hasValue ? state.stored[state.slot[id]] : undefined;
  return isContainer(held) ? held : undefined;
}
/**
 * Find who has a name of an object, its field or the object. A closed recursive property has no field to ask before it
 * opens.
 */
function findNamed(
  state: State,
  id: number,
  name: string,
  source: Readonly<Record<string, unknown>>,
): ProposalNode {
  openClosedProperty(state, id);
  const field = findNamedField(state, id, name);
  return field < 0
    ? createNode('container', id, name, getOwnProperty(source, name))
    : createNode('field', field);
}
/** Find who has a position of a list by the same rule: the field of the row, or the list. */
function findRow(state: State, id: number, name: string): ProposalNode {
  const row = resolveLiveItem(state, state.items[id]![Number(name)]);
  return wasFieldName(state, row)
    ? createNode('field', row)
    : createNode('container', id, name, state.ownRows[state.slot[row]]);
}
