import { isField } from '../../../../structures/graph/utils/isField';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readInstanceTree } from './utils/readInstanceTree';

/**
 * Look for values an input published at occurrences outside the form. An ended row keeps its last published value until
 * its number is taken again, so a value counts when it was not there before the input. Only a field publishes a value.
 * @param former - The published value of each occurrence after the input before; empty for the load.
 * @param engineState - The engine state after the input.
 * @returns One line per value.
 */
export function listLatePublications(
  former: readonly unknown[],
  { state }: EngineState,
): string[] {
  if (!state) return [];
  const { ids } = readInstanceTree(state);
  return state.published.flatMap((value, id) =>
    ids.has(id) ||
    !isField(state.kind[id]!) ||
    value === undefined ||
    Object.is(value, former[id])
      ? []
      : ['a value published outside the form at ' + id],
  );
}
