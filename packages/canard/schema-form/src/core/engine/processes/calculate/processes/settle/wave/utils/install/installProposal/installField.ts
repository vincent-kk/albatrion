import type { State } from '../../../../../../structures/state/types/state';
import { installAt } from '../../../../utils/install/installAt';
import type { NodeEdit, ProposedNode, Touches } from '../../../types/proposal';
import { installFormula } from '../installFormula';
import { protectValue } from '../protectValue';
import { isKept } from './isKept';
import { noteTouches } from './noteTouches';

/**
 * Install the whole value a wave proposes for a field, combined with what is protected at and below it. A value for a
 * hidden field waits for the layout step.
 * @param state - The state in the reaction phase; journals the sources.
 * @param node - The node of the field.
 * @param edit - Its whole value.
 * @param touched - Gains the writes that changed something.
 * @param isInMade - Whether the wave made the object around the field.
 */
export function installField(
  state: State,
  node: ProposedNode,
  edit: Extract<NodeEdit, { form: 'whole' }>,
  touched: Touches,
  isInMade: boolean,
): void {
  const { id } = node;
  if (edit.isOwnResult) return installFormula(state, id, edit.value);
  const value = protectValue(state, id, edit.value);
  if (!isInMade && state.live[id] && isKept(state, id, value)) return;
  if (isInMade || state.live[id])
    noteTouches(state, node, value, touched, isInMade);
  installAt(state, id, value, 'rule');
}
