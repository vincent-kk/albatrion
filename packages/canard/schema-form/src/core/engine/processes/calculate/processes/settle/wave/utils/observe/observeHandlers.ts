import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { projectOutput } from '../../../../../structures/state/utils/readings/projectOutput';
import { findRoot } from '../../../../../structures/state/utils/selections/findRoot';
import type { HandlerFiring } from '../../types/handlerFiring';
import {
  type HandlerWave,
  observeHandler,
} from './observeHandlers/observeHandler';
import { observeEnd } from './observeHandlers/observeEnd';
import { orderFirings } from './observeHandlers/orderFirings';
import { publishUnseen } from './publishUnseen';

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
  if (!injections) return { output: undefined, firing: EMPTY_LIST };
  const read = new Map<number, boolean>();
  injections.trimmedLists.takeEach(state, observeEnd, read);
  if (handlerQueue.size === 0) return { output: undefined, firing: EMPTY_LIST };
  const root = findRoot(state);
  publishUnseen(state, root, read);
  const output = projectOutput(state, root, state.solved[root]);
  const wave: HandlerWave = { output, firings: [] };
  handlerQueue.takeEach(state, observeHandler, wave);
  return { output: wave.output, firing: orderFirings(state, wave.firings) };
}
