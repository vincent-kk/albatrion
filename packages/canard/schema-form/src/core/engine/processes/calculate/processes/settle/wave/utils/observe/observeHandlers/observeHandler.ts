import type { State } from '../../../../../../structures/state/types/state';
import { readAtPath } from '../../../../../../structures/state/utils/address/readAtPath';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { journalWrite } from '../../../../utils/journal/journalWrite';
import { forgetHandler } from '../../../../utils/queue/forgetHandler';
import type { RankReader } from '../../../../utils/ranks/createRankReader';
import { readSelectedHandler } from '../../../../utils/selections/readSelectedHandler';
import type { HandlerFiring } from '../../../types/handlerFiring';

/** The form a wave starts with, and the handlers that see something new in it so far. */
export interface HandlerWave {
  /** The published root output. */
  readonly output: unknown;
  /** The handlers to run. */
  readonly firing: HandlerFiring[];
  /** Reads where a handler's declaration stands while the wave decides nothing. */
  readonly ranks: RankReader;
}

/**
 * Compare what one handler observes with what it observed last. A field whose declarations no longer have a handler
 * forgets the observation, so the same handler runs again when it returns.
 * @param state - The state at the start of a wave; stores the observation, journaled.
 * @param owner - The field of a reached handler; one that is not live observes nothing.
 * @param wave - The form the handler reads; gains the handler when it sees something new.
 */
export function observeHandler(
  state: State,
  owner: number,
  { output, firing, ranks }: HandlerWave,
): void {
  if (!state.live[owner]) return;
  const slot = state.slot[owner];
  const rule = readSelectedHandler(state, owner);
  if (!rule) return forgetHandler(state, slot);
  const path = readTypedPath(state, owner);
  const value = readAtPath(output, path);
  const last = state.injectKey[slot];
  if (last && last[0] === rule.declaration && isDeepSame(last[1], value)) return;
  journalWrite(state, 'injectKey', slot);
  state.injectKey[slot] = [rule.declaration, value];
  state.work.restlessHandlers.push(owner);
  firing.push({ owner, rule, rank: ranks.readRank(owner, rule.edge, rule.contribution, 'last'), path });
}
