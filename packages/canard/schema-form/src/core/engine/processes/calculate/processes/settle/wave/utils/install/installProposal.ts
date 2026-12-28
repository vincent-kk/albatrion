import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { holdRow } from '../../../utils/install/holdRow';
import { writeOwnKeys } from '../../../utils/install/writeOwnKeys';
import type { ProposalNode } from '../../types/proposal';
import { installField } from './installProposal/installField';
import { settleOwnValue } from './installProposal/settleOwnValue';

/**
 * Install what a wave proposes at a field and below it, each value once and combined with what is protected.
 * @param state - The state in the reaction phase; journals the sources.
 * @param node - The node of a field.
 * @param touched - Gains every write that changed the value at its address, with the number of names of the part of its
 *   address that changed.
 * @throws BudgetError when a value reaches past the structure limit.
 */
export function installProposal(
  state: State,
  node: ProposalNode,
  touched: Map<InjectionWrite, number>,
): void {
  if (node.isWhole) return installField(state, node, touched);
  const { id } = node;
  const keys: [string, unknown][] = [];
  for (const edit of node.edits.values()) {
    if (edit.owner === 'field') {
      installProposal(state, edit, touched);
      continue;
    }
    const settled = settleOwnValue(state, edit, touched);
    if (!settled) continue;
    if (state.kind[id] === ARRAY)
      holdRow(state, state.items[id]![Number(edit.name)], settled.value);
    else keys.push([edit.name, settled.value]);
  }
  if (keys.length > 0) writeOwnKeys(state, id, keys);
}
