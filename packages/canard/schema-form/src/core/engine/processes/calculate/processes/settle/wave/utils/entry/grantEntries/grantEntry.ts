import type { ParkedValue } from '../../../../../../structures/state/types/parkedValue';
import type { State } from '../../../../../../structures/state/types/state';
import { closesFields } from '../../../../../../structures/state/utils/readings/closesFields';
import { storeHidden } from '../../../../utils/install/storeHidden';
import { grantField } from '../grantField';
import { keepsOriginal } from '../keepsOriginal';

/** The fields one layout step supplies. */
export interface GrantedStep {
  /** Whether the step is the first one of the caller's input. */
  readonly isInput: boolean;
  /** The fields that keep what they appeared with until the input settles, a field after its parent. */
  readonly claimed: number[];
  /** What a rule proposed for fields that appeared with another value, a field after its parent. */
  readonly proposed: (readonly [id: number, value: ParkedValue])[];
  /** Whether a container closes the fields below it (`closesFields`) or lies in one that does; the step gives them nothing. */
  readonly closed: Map<number, boolean>;
  /** Whether a rule cut a container in this wave or one above it; what appears below takes no default. */
  readonly cut: Map<number, boolean>;
}

/**
 * Give one field that appears its value. A field below a value read whole gets nothing: it leaves with the next step. What was
 * written there still ends the source it kept.
 * @param state - The state after a layout step; stores the source, journaled.
 * @param id - A field that appears; its parent has had its turn. One that is not live after all is passed over.
 * @param step - The step; notes the field.
 */
export function grantEntry(
  state: State,
  id: number,
  { isInput, claimed, proposed, closed, cut }: GrantedStep,
): void {
  if (!state.live[id]) return;
  const parent = state.parent[id];
  const written = state.work.parked.get(state.slot[id]);
  // What a rule proposed around the field leaves no place for a default, but an original returns before it.
  const isCut = !isInput && liesCut(state, parent, cut);
  const returns = isCut && keepsOriginal(state, id);
  if (returns) closed.set(parent, false);
  if (returns || !liesClosed(state, parent, closed)) {
    if (!grantField(state, id, isInput)) return;
    claimed.push(id);
    if (written && !isInput) proposed.push([id, written]);
    return;
  }
  claimed.push(id);
  if (written || isCut) storeHidden(state, id, written?.value);
}

/** Tell whether a container closes the fields below it or lies in one that does, whichever of them appeared in this step. */
function liesClosed(
  state: State,
  id: number,
  closed: GrantedStep['closed'],
): boolean {
  const known = closed.get(id);
  if (known !== undefined || id < 0) return known === true;
  const isClosed =
    closesFields(state, id) || liesClosed(state, state.parent[id], closed);
  closed.set(id, isClosed);
  return isClosed;
}

/** Tell whether a rule cut a container in this wave or one above it. */
function liesCut(state: State, id: number, cut: GrantedStep['cut']): boolean {
  if (id < 0 || state.work.cut.size === 0) return false;
  const known = cut.get(id);
  if (known !== undefined) return known;
  const isCut =
    state.work.cut.holds(state, id) || liesCut(state, state.parent[id], cut);
  cut.set(id, isCut);
  return isCut;
}
