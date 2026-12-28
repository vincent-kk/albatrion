import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { isCanonicalArrayIndex } from '@/schema-form/core/engine/foundations/utils/paths/isCanonicalArrayIndex';

import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';
import type { ProposalNode } from '../../../types/proposal';
import { createNode } from './createNode';
import { openValue } from './openValue';

/**
 * Follow one name below a field the wave has not given a whole value. Only a container that stands is divided into the
 * addresses below it. Where none stands, or one of the other kind, the write makes a new value, and the node holds it.
 * @param state - The form as the wave found it.
 * @param node - A field without a whole value; gains the address below it, or becomes whole.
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
  const kind = state.kind[id];
  const source = state.live[id] ? state.stored[state.slot[id]] : undefined;
  const isUnopened = state.template[id].propertyRegions?.has(state.local[id]);
  let next: ProposalNode;
  if (kind === OBJECT && isPlainObject(source) && !isUnopened)
    next = findNamed(state, id, name, source);
  else if (
    kind === ARRAY &&
    Array.isArray(source) &&
    isCanonicalArrayIndex(name)
  ) {
    if (Number(name) >= state.members[id]) return 'missing';
    next = findRow(state, id, name);
  } else return openValue(state, node, name, source);
  node.edits.set(name, next);
  return next;
}
/** Find who has a name of an object: the field declared there, or the object. */
function findNamed(
  state: State,
  id: number,
  name: string,
  source: Readonly<Record<string, unknown>>,
): ProposalNode {
  const first = state.template[id].childByKey[state.local[id]]!.get(name)?.[0];
  if (first === undefined)
    return createNode('container', id, name, getOwnProperty(source, name));
  const live = findLiveChild(state, id, name);
  return createNode('field', live < 0 ? state.instanceMap[id][first] : live);
}
/** Find who has a position of a list: the field of the row, or the list. */
function findRow(state: State, id: number, name: string): ProposalNode {
  const row = resolveLiveItem(state, state.items[id]![Number(name)]);
  return state.template[row].isUndeclared
    ? createNode('container', id, name, state.ownRows[state.slot[row]])
    : createNode('field', row);
}
