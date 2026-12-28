import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import type { NodeEdit, ProposedNode, Touches } from '../../../types/proposal';
import { readHeldRecord } from '../../../../utils/install/readHeldRecord';
import { joinHeld } from '../joinHeld';
import { noteTouches } from './noteTouches';

/**
 * Combine what a wave proposes for a key or a row without a field with what the input brought there.
 * @param state - The state before the value is stored; read only.
 * @param node - The node of the key or the row.
 * @param edit - Its whole value.
 * @param touched - Gains the writes that changed something.
 * @param isInMade - Whether the wave made the container.
 * @returns The value to store, or undefined when the container has it already.
 */
export function settleOwnValue(
  state: State,
  node: ProposedNode,
  edit: Extract<NodeEdit, { form: 'whole' }>,
  touched: Touches,
  isInMade: boolean,
): { readonly value: unknown } | undefined {
  const { id, name } = node;
  const slot = state.slot[id];
  const brought = getOwnProperty(Object(readHeldRecord(state, slot)), name);
  const value = joinHeld(brought, edit.value);
  const isTouched = noteTouches(state, node, value, touched, isInMade);
  if (isTouched) return { value };
  // A container that a void or a clearing write made shows, though no value at the end of an address changed.
  if (!edit.hasOpened) return undefined;
  const held =
    state.kind[id] === ARRAY
      ? state.ownRows[state.slot[state.items[id]![Number(name)]]]
      : getOwnProperty(Object(state.stored[slot]), name);
  return isDeepSame(value, held) ? undefined : { value };
}
