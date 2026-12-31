import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { hasMixedRoute } from '../../../../../../structures/state/utils/selections/hasMixedRoute';
import { hasSeveralTypes } from '../../../../../../structures/state/utils/selections/hasSeveralTypes';
import { SHOWN_TYPE } from '../../../../constants/shownType';
import { requireOutputs } from '../../../outputs/requireOutputs';
import { hasReaders } from '../../../queue/hasReaders';
import { toggleReader } from '../../../readers/toggleReader';
import { readsOutputAt } from '../../readsOutputAt';
import type { CellWalk } from '../../walkCell';
import { type WatchChanges, recordWatchChange } from './recordWatchChange';

/** A position cell between two bindings: the way it is bound to and the one its address takes now. */
export interface CellMove extends CellWalk {
  /** The position cell. */
  readonly cell: number;
  /** The places of the way it is bound to; none before its first binding. */
  readonly old: readonly number[];
}

/**
 * Register a cell along its new way, or take it off its old one. Each list on a way tells the cell when another row stands
 * at the position, and each address of several types when another one shows there, because that one takes the next step.
 * What shows is told by the last place alone, and by a list whose output can leave that row out: a change
 * above that reaches the value there reaches the place too. What both ways ask of a place at the same step is left as it is.
 * @param state - The state that records output readers and queues newly read outputs.
 * @param move - The cell and its two ways.
 * @param isOn - True to register along the new way, false to leave the old one.
 * @param changes - Membership changes to publish once all cells have moved.
 */
export function togglePlaces(
  state: State,
  { cell, old, way, path }: CellMove,
  isOn: boolean,
  changes: WatchChanges,
): void {
  const places = isOn ? way : old;
  const others = isOn ? old : way;
  const address = state.template[cell].position[state.local[cell]]!;
  for (let index = 0; index < places.length; index++) {
    const at = state.slot[places[index]];
    const isShared = index < others.length && state.slot[others[index]] === at;
    const step = path[index];
    if (typeof step === 'number' && !isShared && hasList(state, places[index]))
      recordWatchChange(changes, at, step, cell, isOn);
    if (
      step !== undefined &&
      !isShared &&
      (hasSeveralTypes(state, places[index]) || hasMixedRoute(state, places[index]))
    )
      recordWatchChange(changes, at, SHOWN_TYPE, cell, isOn);
    if (!readsOutputAt(index, places.length, address)) continue;
    if (isShared && readsOutputAt(index, others.length, address)) continue;
    if (isOn && hasReaders(state, cell)) requireOutputs(state, at);
    toggleReader(state, at, cell, isOn);
  }
}

/** A numeric key watches rows only where one of the declarations supplies a list. */
function hasList(state: State, id: number): boolean {
  return (
    state.kind[id] === ARRAY ||
    state.selectionAt[id]?.twins.some(
      (local) => state.template[id].kind[local] === ARRAY,
    ) === true
  );
}
