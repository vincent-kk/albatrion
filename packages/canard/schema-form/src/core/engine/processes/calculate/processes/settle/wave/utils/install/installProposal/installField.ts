import type { InjectionWrite } from '../../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../../structures/state/types/state';
import { installAt } from '../../../../utils/install/installAt';
import type { ProposalNode } from '../../../types/proposal';
import { installFormula } from '../installFormula';
import { protectValue } from '../protectValue';
import { isKept } from './isKept';
import { noteTouches } from './noteTouches';

/**
 * Install the whole value a wave proposes for a field, combined with what is protected at and below it. A value for a
 * hidden field waits for the layout step.
 * @param state - The state in the reaction phase; journals the sources.
 * @param node - The node of the field.
 * @param touched - Gains the writes that changed something.
 */
export function installField(
  state: State,
  node: ProposalNode,
  touched: Map<InjectionWrite, number>,
): void {
  const { id } = node;
  if (node.isCalculated) return installFormula(state, id, node.value);
  const value = protectValue(state, id, node.value);
  if (state.live[id]) {
    if (isKept(state, id, value)) return;
    noteTouches(state, node, value, touched);
  }
  installAt(state, id, value, 'rule');
}
