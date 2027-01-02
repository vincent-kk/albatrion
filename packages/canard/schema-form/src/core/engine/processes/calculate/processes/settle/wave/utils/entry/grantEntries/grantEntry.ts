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
  readonly claimedFields: number[];
  /** What a rule proposed for fields that appeared with another value, a field after its parent. */
  readonly proposedValues: (readonly [id: number, value: ParkedValue])[];
  /** Whether a container closes the fields below it (`closesFields`) or lies in one that does; the step gives them nothing. */
  readonly closureByField: Map<number, boolean>;
  /** Whether a rule cut a container in this wave or one above it; what appears below takes no default. */
  readonly cutByField: Map<number, boolean>;
}

/**
 * Give one field that appears its value. A field below a value read whole gets nothing: it leaves with the next step. What was
 * written there has no place, and where the container around was cut, what the address kept ends.
 * @param state - The state after a layout step; stores the source, journaled.
 * @param id - A field that appears; its parent has had its turn. One that is not live after all is passed over.
 * @param step - The step; notes the field.
 */
export function grantEntry(
  state: State,
  id: number,
  { isInput, claimedFields, proposedValues, closureByField, cutByField }: GrantedStep,
): void {
  if (!state.live[id]) return;
  const parent = state.parent[id];
  const written = state.work.parkedValues.get(state.slot[id]);
  // What a rule proposed around the field leaves no place for a default, but an original returns before it.
  const isCut = !isInput && liesCut(state, parent, cutByField);
  const isReturning = isCut && keepsOriginal(state, id);
  if (isReturning) closureByField.set(parent, false);
  if (isReturning || !liesClosed(state, parent, closureByField)) {
    if (!grantField(state, id, isInput)) return;
    claimedFields.push(id);
    if (written && !isInput) proposedValues.push([id, written]);
    return;
  }
  claimedFields.push(id);
  if (isCut) storeHidden(state, id, undefined);
}

/** Tell whether a container closes the fields below it or lies in one that does, whichever of them appeared in this step. */
function liesClosed(
  state: State,
  id: number,
  closed: GrantedStep['closureByField'],
): boolean {
  const knownAnswer = closed.get(id);
  if (knownAnswer !== undefined || id < 0) return knownAnswer === true;
  const isClosed =
    closesFields(state, id) || liesClosed(state, state.parent[id], closed);
  closed.set(id, isClosed);
  return isClosed;
}

/** Tell whether a rule cut a container in this wave or one above it. */
function liesCut(state: State, id: number, cut: GrantedStep['cutByField']): boolean {
  if (id < 0 || state.work.cutContainers.size === 0) return false;
  const knownAnswer = cut.get(id);
  if (knownAnswer !== undefined) return knownAnswer;
  const isCut =
    state.work.cutContainers.holds(state, id) || liesCut(state, state.parent[id], cut);
  cut.set(id, isCut);
  return isCut;
}
