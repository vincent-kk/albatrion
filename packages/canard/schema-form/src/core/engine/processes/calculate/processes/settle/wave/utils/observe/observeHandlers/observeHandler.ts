import type { State } from '../../../../../../structures/state/types/state';
import { readAtPath } from '../../../../../../structures/state/utils/address/readAtPath';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { journalWrite } from '../../../../utils/journal/journalWrite';
import { readSelectedHandler } from '../../../../utils/selections/readSelectedHandler';
import type { HandlerFiring } from '../../../types/handlerFiring';

/** The form a wave starts with, and the handlers that see something new in it so far. */
export interface HandlerWave {
  /** The published root output. */
  readonly output: unknown;
  /** The handlers to run. */
  readonly firing: HandlerFiring[];
}

/**
 * Compare what one handler observes with what it observed last.
 * @param state - The state at the start of a wave; stores the observation, journaled.
 * @param owner - The field of a reached handler; one that is not live observes nothing.
 * @param wave - The form the handler reads; gains the handler when it sees something new.
 */
export function observeHandler(
  state: State,
  owner: number,
  { output, firing }: HandlerWave,
): void {
  const rule = state.live[owner]
    ? readSelectedHandler(state, owner)
    : undefined;
  if (!rule) return;
  const path = readTypedPath(state, owner);
  const value = readAtPath(output, path);
  const slot = state.slot[owner];
  const last = state.injectKey[slot];
  if (last && last[0] === rule.declaration && isDeepSame(last[1], value)) return;
  journalWrite(state, 'injectKey', slot);
  state.injectKey[slot] = [rule.declaration, value];
  state.work.restlessHandlers.push(owner);
  firing.push({ owner, rule, path });
}
