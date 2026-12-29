import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty, setDataProperty } from '@winglet/common-utils/object';

import { EMPTY } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../../structures/state/utils/address/findLiveChild';
import { isExtraKey } from '../../../../../../structures/state/utils/readings/isExtraKey';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { listFields } from '../../../../utils/install/listFields';
import { readHeldRecord } from '../../../../utils/install/readHeldRecord';
import { CUT, CUT_BY_LIST } from '../../../constants/connection';
import type { Protect } from '../../../types/protect';
import type { Standing } from '../../../types/standing';
import { joinHeld } from '../joinHeld';
import { goesOn } from './goesOn';
import { isCut } from './isCut';
import { noteCut } from './noteCut';

/**
 * Keep the protected children of an object and, when the object itself is protected, the undeclared keys it brought.
 * @param state - The state; reads the children, `heldAt` and `heldRecords`. `cut` gains an object that does not go on and has
 *   a hidden field.
 * @param id - A live object.
 * @param value - The proposal.
 * @param standing - What the writes above the object left of what stood there.
 * @param protect - Applied to each live child and its proposed value.
 * @returns The value to install.
 */
export function protectRecord(
  state: State,
  id: number,
  value: unknown,
  standing: Standing,
  protect: Protect,
): unknown {
  const slot = state.slot[id];
  const isHeld = state.heldAt[slot] === state.operation;
  if (isHeld && !isPlainObject(state.stored[slot])) return state.stored[slot];
  const below: Standing =
    standing.connection === CUT_BY_LIST || goesOn(state, id, value, standing)
      ? standing
      : { fresh: standing.fresh, connection: CUT };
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
  let hasHidden = false;
  for (const field of listFields(state, id)) {
    const child = findLiveTwin(state, field);
    if (child < 0) {
      hasHidden = true;
      continue;
    }
    const name = state.template[field].key[state.local[field]];
    const portion = getOwnProperty(proposed, name);
    const kept = protect(state, child, portion, below);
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
  const kept = result ?? value;
  if (hasHidden && isCut(state, id, value, standing))
    noteCut(state, id, kept, standing.connection);
  return kept;
}
