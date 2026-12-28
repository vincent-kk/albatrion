import { hasHandlers } from '../../../../../structures/graph/utils/hasHandlers';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import type { HandlerFiring } from '../../types/handlerFiring';
import { type HandlerWave, observeHandler } from './observeHandlers/observeHandler';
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
  if (!hasHandlers(state.graph) || (handlerQueue.size === 0 && !isMasked))
    return { output: undefined, firing: EMPTY_LIST };
  const wave: HandlerWave = { output: readRootProjection(state), firing: [] };
  handlerQueue.takeEach(state, observeHandler, wave);
  return { output: wave.output, firing: orderFirings(state, wave.firing) };
}
