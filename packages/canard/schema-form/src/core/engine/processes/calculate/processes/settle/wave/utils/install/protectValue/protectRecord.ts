import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import { VIRTUAL } from '../../../../../../structures/graph/constants/occurrenceKinds';
import { EMPTY } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { isExtraKey } from '../../../../../../structures/state/utils/readings/isExtraKey';
import {
  CUT,
  CUT_BY_LIST,
  type Connection,
} from '../../../constants/connection';
import type { Proposal } from '../../../types/proposal';
import type { Protect } from '../../../types/protect';
import { readHeldRecord } from '../../../../utils/install/readHeldRecord';
import { joinHeld } from '../joinHeld';
import { goesOn } from './goesOn';

/**
 * Keep the protected children of an object and, when the object itself is protected, the undeclared keys it brought.
 * @param state - The state; reads the children, `heldAt` and `heldRecords`.
 * @param id - A live object.
 * @param value - The proposal.
 * @param fresh - The objects of the proposal that replace nothing.
 * @param connection - How the container around the object relates to what stood there.
 * @param protect - Applied to each live child and its proposed value.
 * @returns The value to install.
 */
export function protectRecord(
  state: State,
  id: number,
  value: unknown,
  fresh: Proposal['fresh'] | undefined,
  connection: Connection,
  protect: Protect,
): unknown {
  const slot = state.slot[id];
  const isHeld = state.heldAt[slot] === state.operation;
  if (isHeld && !isPlainObject(state.stored[slot])) return state.stored[slot];
  const isConnected = goesOn(state, id, value, fresh, connection);
  const below = isConnected || connection === CUT_BY_LIST ? connection : CUT;
  const isCut = !isConnected && (!isHeld || connection === CUT_BY_LIST);
  const declared = state.contentTemplate[id].childByKey[state.contentLocal[id]]!;
  const proposed: Readonly<Record<string, unknown>> = isPlainObject(value)
    ? value
    : EMPTY;
  let result: Record<string, unknown> | undefined =
    isHeld && !isPlainObject(value) ? {} : undefined;
  const keep = (key: string, kept: unknown): void => {
    result ??= { ...proposed };
    if (kept === undefined) delete result[key];
    else setDataProperty(result, key, kept);
  };
  const map = state.contentMap[id];
  for (const [name, [first]] of declared) {
    if (state.kind[map[first]] === VIRTUAL) continue;
    const child = findLiveChild(state, id, name);
    if (child < 0) {
      if (isCut) state.work.severed.add(map[first]);
      continue;
    }
    const portion = getOwnProperty(proposed, name);
    const kept = protect(state, child, portion, fresh, below);
    if (kept !== portion) keep(name, kept);
  }
  const held = readHeldRecord(state, slot);
  const brought: Readonly<Record<string, unknown>> = isPlainObject(held)
    ? held
    : EMPTY;
  for (const key of Object.keys(brought))
    if (
      isExtraKey(state, id, brought, key) &&
      !(declared.has(key) && findLiveChild(state, id, key) >= 0)
    )
      keep(key, joinHeld(brought[key], getOwnProperty(proposed, key)));
  return result ?? value;
}
