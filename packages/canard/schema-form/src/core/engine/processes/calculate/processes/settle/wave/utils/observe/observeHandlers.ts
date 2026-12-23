import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { readAtPath } from '../../../../../structures/state/utils/address/readAtPath';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { readSelectedHandler } from '../../../utils/selections/readSelectedHandler';
import type { HandlerFiring } from '../../types/handlerFiring';
import { orderFirings } from './observeHandlers/orderFirings';
import { readRootProjection } from './readRootProjection';

/** The published form a wave starts with and the handlers that see something new in it. */
interface HandlerObservation {
  readonly output: unknown;
  readonly firing: readonly HandlerFiring[];
}

/**
 * Compare what every reached handler observes, its declaration and the published value of its field, with what it
 * observed last.
 * @param state - The state at the start of a wave; empties `handlerQueue` and stores the observations, journaled.
 * @returns The root output every handler of the wave reads and the handlers to run, in their order.
 */
export function observeHandlers(state: State): HandlerObservation {
  const {
    injections,
    work: { handlerQueue },
  } = state;
  const isMasked = state.graph.hasMaskedInjections && injections?.dirty.size;
  if (!injections || (handlerQueue.size === 0 && !isMasked))
    return { output: undefined, firing: EMPTY_LIST };
  const output = readRootProjection(state);
  const firing: HandlerFiring[] = [];
  for (const owner of handlerQueue) {
    const rule = state.live[owner]
      ? readSelectedHandler(state, owner)
      : undefined;
    if (!rule) continue;
    const path = readTypedPath(state, owner);
    const value = readAtPath(output, path);
    const slot = state.slot[owner];
    const last = state.injectKey[slot];
    if (last && last[0] === rule.contribution && isDeepSame(last[1], value))
      continue;
    journalWrite(state, state.injectKey, slot, last);
    state.injectKey[slot] = [rule.contribution, value];
    state.work.restlessHandlers.add(owner);
    firing.push({ owner, rule, path });
  }
  handlerQueue.clear();
  return { output, firing: orderFirings(state, firing) };
}
