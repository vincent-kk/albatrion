import type { BlueprintChildEntry } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedSourceValue } from './readSelectedSourceValue';

/**
 * Read a fold's held source once per position, before interpreting a candidate.
 * @param state - Stable store and fold choices from complete layouts
 * @param parent - Source owning the repeated or fixed position
 * @param index - Physical index at the current address
 * @param entries - All potential kinds authored for the position
 * @param supplied - Unsplit input for a position that has yet to acquire a lifetime
 * @returns Shared input, absent for positions with a single candidate
 */
export const readFoldProjection = (
  state: ProjectionState,
  parent: FieldSource,
  index: number,
  entries: readonly BlueprintChildEntry[],
  supplied: ModelValue,
): FoldProjection | undefined => {
  if (entries.length < 2) return undefined;
  const position = JSON.stringify([parent.slot, index]);
  const switched = state.folds.get(position);
  let installed:
    | { source: FieldSource; node: BlueprintChildEntry['node'] }
    | undefined;
  for (const { node } of entries) {
    const key = state.input.resolveSourceSlot(
      [...parent.path, index],
      node.id,
      parent.slot,
    );
    const source = state.input.sources.get(key);
    if (switched !== undefined) {
      if (key !== switched) continue;
      return {
        position,
        slot: switched,
        value:
          source &&
          readSelectedSourceValue(state.input, source, node, [], true),
      };
    }
    if (source?.unboundItem)
      return {
        position,
        unbound: source,
        value: readSelectedSourceValue(state.input, source, node, [], true),
      };
    if (source?.instance === undefined) continue;
    installed ??= { source, node };
    if (state.input.previouslyLiveInstances.has(source.instance)) {
      installed = { source, node };
      break;
    }
  }
  return {
    position,
    slot: installed?.source.slot,
    value: installed
      ? readSelectedSourceValue(
          state.input,
          installed.source,
          installed.node,
          [],
          true,
        )
      : supplied,
  };
};
