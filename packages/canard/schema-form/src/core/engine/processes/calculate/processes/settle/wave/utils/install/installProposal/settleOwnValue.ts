import { getOwnProperty } from '@winglet/common-utils/object';

import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../../structures/state/types/state';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import type { ProposalNode } from '../../../types/proposal';
import { joinHeld } from '../joinHeld';
import { noteTouches } from './noteTouches';

/**
 * Combine what a wave proposes for a key or a row without a field with what the input brought there.
 * @param state - The state before the value is stored; read only.
 * @param node - The node of the key or the row.
 * @param touched - Gains the writes that changed something.
 * @returns The value to store, or undefined when the container has it already.
 */
export function settleOwnValue(
  state: State,
  node: ProposalNode,
  touched: Map<InjectionWrite, number>,
): { readonly value: unknown } | undefined {
  const { id, name } = node;
  const slot = state.slot[id];
  const brought =
    state.heldAt[slot] === state.operation
      ? getOwnProperty(state.work.heldRecords.get(slot) ?? {}, name)
      : undefined;
  const value = joinHeld(brought, node.value);
  const isTouched = noteTouches(state, node, value, touched);
  if (isTouched) return { value };
  // A container that a void or a clearing write made shows, though no value at the end of an address changed.
  if (!node.isOpened) return undefined;
  const held =
    state.kind[id] === ARRAY
      ? state.ownRows[state.slot[state.items[id]![Number(name)]]]
      : getOwnProperty(Object(state.stored[slot]), name);
  return isDeepSame(value, held) ? undefined : { value };
}
