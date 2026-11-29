import type { BlueprintChildEntry } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectionState } from '../../types/projectionState';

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
  if (switched !== undefined)
    return {
      position,
      slot: switched,
      value: state.input.sources.get(switched)?.value,
    };
  let installed: FieldSource | undefined;
  for (const { node } of entries) {
    const key = state.input.resolveSourceSlot(
      [...parent.path, index],
      node.id,
      parent.slot,
    );
    const source = state.input.sources.get(key);
    if (source?.unboundItem)
      return { position, unbound: source, value: source.value };
    if (source?.instance === undefined) continue;
    installed ??= source;
    if (state.input.previouslyLiveInstances.has(source.instance)) {
      installed = source;
      break;
    }
  }
  return {
    position,
    slot: installed?.slot,
    value: installed ? installed.value : supplied,
  };
};
