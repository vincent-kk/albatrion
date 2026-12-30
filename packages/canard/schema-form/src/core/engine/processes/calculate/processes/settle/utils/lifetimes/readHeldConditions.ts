import type { EngineState } from '../../../../structures/state/types/engineState';

/**
 * Read which conditions told from a field hold (contract `Calculator.readHeldConditions`). Those of a recursive field are decided
 * in the template that holds it, so the template of its own fields is not asked.
 * @param engineState - The engine state after an operation.
 * @param ref - A lifetime.
 * @returns Their authored addresses.
 */
export function readHeldConditions(
  { state, idOf }: Pick<EngineState, 'state' | 'idOf'>,
  ref: number,
): readonly string[] {
  const id = idOf.get(ref);
  const boundGates = id === undefined ? undefined : state?.template[id].boundGates;
  if (!state || id === undefined || !boundGates) return [];
  const map = state.instanceMap[id];
  // Whichever type an address shows, one of them alone can be the host of its conditions.
  const hosts = state.selectionAt[id]?.twins ?? [state.local[id]];
  return [...boundGates].flatMap(([occurrence, { input, host }]) =>
    hosts.includes(host) && state.solved[map[occurrence]] === true
      ? [input.schemaPath]
      : [],
  );
}
