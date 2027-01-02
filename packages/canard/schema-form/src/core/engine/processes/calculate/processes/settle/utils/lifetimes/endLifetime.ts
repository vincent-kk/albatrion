import type { OccurrenceRef } from '../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../structures/state/types/engineState';

/**
 * End a lifetime the outcome lists as departed, whichever way its field left. What is kept by its number goes, and the
 * place it had, which a hidden row keeps, holds no lifetime any more: a field that shows there again begins a new one.
 * The place is found by the number until the outcome is published, so that entry goes when the next operation begins.
 * @param engineState - The engine state; its tables lose the lifetime and `departed` gains it.
 * @param ref - The ended lifetime.
 */
export function endLifetime(
  engineState: EngineState,
  ref: OccurrenceRef,
): void {
  const { readings, sourcePairs, assembled, staleSources, interactions } =
    engineState;
  for (const held of [
    readings,
    sourcePairs,
    assembled,
    staleSources,
    interactions,
  ])
    held.delete(ref);
  engineState.departed.push(ref);
  const id = engineState.idOf.get(ref)!;
  if (engineState.refOf[id] === ref) engineState.refGen[id] = -1;
}
