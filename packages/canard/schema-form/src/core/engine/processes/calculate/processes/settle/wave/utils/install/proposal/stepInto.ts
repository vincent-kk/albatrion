import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../../structures/state/utils/selections/findLayoutTwin';
import { findSourceLayout } from '../../../../../../structures/state/utils/selections/findSourceLayout';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import { wasFieldName } from '../../../../utils/install/wasFieldName';
import type { ProposalNode } from '../../../types/proposal';
import { createNode } from './createNode';
import { findNamedField } from './findNamedField';
import { makeContainer } from './makeContainer';
import { isDivided } from './stepInto/isDivided';
import { openClosedProperty } from './stepInto/openClosedProperty';
import { listOwnRows } from './stepInto/listOwnRows';
import { readKept } from './stepInto/readKept';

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
    node.edit.form === 'made' ? node.edit.container : readKept(state, id);
  const isRow = typeof step === 'number';
  if (!(isRow ? isArray(held) : isPlainObject(held)))
    makeContainer(
      state,
      node,
      isRow,
      node.edit.form === 'stands' && isArray(held),
    );
  // Where nothing shows the edit is no value of the field yet, and waits for the grant with the rest of what the address keeps.
  else if (node.edit.form === 'stands' && !isDivided(state, id, step))
    node.edit = { form: 'whole', value: listOwnRows(state, id, held), isEdited: state.live[id] };
  if (node.edit.form === 'whole') return undefined;
  const container = node.edit.form === 'made' ? node.edit.container : held;
  let next: ProposalNode;
  if (isPlainObject(container)) next = findNamed(state, id, name, container);
  else {
    const list = isRow ? findLayoutTwin(state, id, ARRAY) : -1;
    // A list the write made has no position.
    if (list < 0 || node.edit.form === 'made' || Number(step) >= state.members[list])
      return 'missing';
    next = findRow(state, list, name);
  }
  node.edits.set(name, next);
  return next;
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
    : createNode(
        'field',
        state.live[field] ? field : findSourceLayout(state, field),
      );
}
/** Find who has a position of a list by the same rule: the field of the row, or the list. */
function findRow(state: State, id: number, name: string): ProposalNode {
  const row = resolveLiveItem(state, state.items[id]![Number(name)]);
  return wasFieldName(state, row)
    ? createNode('field', row)
    : createNode('container', id, name, state.ownRows[state.slot[row]]);
}
