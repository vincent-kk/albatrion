import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { holdRow } from '../../../utils/install/holdRow';
import { writeOwnKeys } from '../../../utils/install/writeOwnKeys';
import type { ProposedNode, Touches } from '../../types/proposal';
import { installField } from './installProposal/installField';
import { installMade } from './installProposal/installMade';
import { settleOwnValue } from './installProposal/settleOwnValue';

/**
 * Install what a wave proposes at a field and below it, each value once and combined with what is protected.
 * @param state - The state in the reaction phase; journals the sources.
 * @param node - The node of a field.
 * @param touched - Gains every write that changed the value at its address, with the number of names of the part of its
 *   address that changed.
 * @param isInMade - Whether the wave made the object around the field.
 * @throws BudgetError when a value reaches past the structure limit.
 */
export function installProposal(
  state: State,
  node: ProposedNode,
  touched: Touches,
  isInMade = false,
): void {
  const { id, edit } = node;
  if (edit.form === 'whole')
    return installField(state, node, edit, touched, isInMade);
  const isMade = edit.form === 'made';
  if (isMade && !installMade(state, id, edit.container)) return;
  const keys: [string, unknown][] = [];
  for (const below of node.edits.values()) {
    if (below.ownerKind === 'field') {
      installProposal(state, below, touched, isMade);
      continue;
    }
    if (below.edit.form !== 'whole') continue;
    const settled = settleOwnValue(state, below, below.edit, touched, isMade);
    if (!settled) continue;
    if (state.kind[id] === ARRAY)
      holdRow(state, state.items[id]![Number(below.name)], settled.value);
    else keys.push([below.name, settled.value]);
  }
  if (keys.length > 0) writeOwnKeys(state, id, keys);
}
