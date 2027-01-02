import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import type { HandlerFiring } from '../../types/handlerFiring';
import { invokeFixedHandler } from './invokeFixedHandler';

/**
 * Run the handlers of a wave on the form the wave started with. None sees what another one, or a formula of the same
 * wave, asks for.
 * @param state - The state, unchanged since the observation.
 * @param output - The root output as the wave starts.
 * @param firing - The handlers in their order.
 * @returns The writes in the order they take effect: a later one wins.
 */
export function invokeHandlers(
  state: State,
  output: unknown,
  firing: readonly HandlerFiring[],
): InjectionWrite[] {
  return firing.flatMap((each) => invokeFixedHandler(state, each, output));
}
