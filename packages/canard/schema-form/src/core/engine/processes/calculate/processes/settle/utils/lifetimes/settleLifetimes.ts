import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { readOriginal } from '../../../../structures/state/utils/readings/readOriginal';
import { admitLifetime } from './admitLifetime';
import { passLifetimeOn } from './passLifetimeOn';
import { orderPreviousLayout } from './orderPreviousLayout';

/** The lifetimes an operation ended, and those it moved. */
type LifetimeChanges = Pick<SettledOutcome, 'departures' | 'relocations'>;

/**
 * Begin and end the lifetimes of the fields whose liveness the operation changed (`InputRecord.flippedOccurrences`), wherever they
 * lie. The last published outcome decides: a published field that shows no more ended, one that shows and was not
 * published begins, one that shows again goes on and is only read again, and one that came and went is nothing. No other
 * field is asked, so the work follows what changed.
 * @param engineState - The refs and readings of the last outcome. Gains the new refs, and the places at which each parent
 *   that goes on has other children.
 * @param state - The committed state.
 * @param moved - The lifetimes the input moved, with the address each had.
 * @param changed - Gains the fields that begin or show again and the parents that go on.
 * @returns The ended lifetimes in the layout before, each with the original it had, and the moved ones that go on.
 */
export function settleLifetimes(
  engineState: EngineState,
  state: State,
  moved: LifetimeChanges['relocations'],
  changed: Set<number>,
): LifetimeChanges {
  const { readings, refOf, refGen, idOf, childLayouts } = engineState;
  const { live, generation, parent, slot } = state;
  const ended = new Set<number>();
  for (const id of state.flippedOccurrences) passLifetimeOn(engineState, state, id);
  for (const id of state.flippedOccurrences) {
    const wasShown = refGen[id] === generation[id] && readings.has(refOf[id]);
    if (live[id]) changed.add(id);
    if (live[id] === wasShown) continue;
    if (wasShown) ended.add(id);
    else admitLifetime(engineState, state, id);
    const up = parent[id];
    // A parent that begins is read as a whole, and one that ended is not read.
    if (up < 0 || !live[up] || refGen[up] !== generation[up] || !readings.has(refOf[up])) continue;
    changed.add(up);
    const places = childLayouts.get(up);
    if (places) places.add(slot[id]);
    else childLayouts.set(up, new Set([slot[id]]));
  }
  if (!ended.size) return { departures: EMPTY_LIST, relocations: moved };
  const departures: SettledOutcome['departures'][number][] = [];
  for (const id of orderPreviousLayout(engineState, state, ended))
    departures.push({ ref: refOf[id], original: readOriginal(state, id, true) });
  const relocations: SettledOutcome['relocations'][number][] = [];
  for (const entry of moved) if (!ended.has(idOf.get(entry.ref)!)) relocations.push(entry);
  return { departures, relocations };
}
