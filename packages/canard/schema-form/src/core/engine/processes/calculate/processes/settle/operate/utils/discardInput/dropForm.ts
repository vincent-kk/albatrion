import type { EngineState } from '../../../../../structures/state/types/engineState';

/**
 * Give up a form that never settled, and the lifetimes it admitted.
 * @param engineState - The engine state inside the first input; holds no form after the call.
 * @param context - The context the engine held before the input.
 */
export function dropForm(engineState: EngineState, context: unknown): void {
  engineState.context = context;
  engineState.state = undefined;
  const { idOf, readings, sourcePairs, assembled, staleSources } = engineState;
  for (const held of [idOf, readings, sourcePairs, assembled, staleSources])
    held.clear();
  engineState.refOf.length = engineState.refGen.length = 0;
  engineState.nextRef = engineState.compiled.fields.length;
}
