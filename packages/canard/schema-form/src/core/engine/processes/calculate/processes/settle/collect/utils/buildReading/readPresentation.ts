import { readSelectedFlags } from './readSelectedFlags';
import type { Reading } from '../../../../../structures/contract/types/calculator';
import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { State } from '../../../../../structures/state/types/state';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Read the field's joined presentation controls and its parent's selected required names.
 * @param state - The settled state.
 * @param id - The live occurrence.
 * @param facts - The fixed declaration for this type.
 * @param selected - The current selection when the declaration is conditional.
 * @param required - The mark of this binding when no selected parent supplies one.
 * @returns The four presentation members of its reading.
 */
export function readPresentation(state: State, id: number, facts: FieldFacts, selected: SelectedFacts | undefined, required: boolean):
  Pick<Reading, 'isVisible' | 'isReadOnly' | 'isDisabled' | 'isRequired'> {
  const map = state.instanceMap[id];
  const flags = selected?.flags ?? facts.flags;
  const parent = state.parent[id];
  // A row has no name that its list could require, and the root of its template is spelled with an empty one.
  const isNamed = parent >= 0 && state.kind[parent] === OBJECT;
  const named = isNamed && state.template[parent].selections?.has(state.local[parent]) ? readSelection(state, parent)?.requiredNames : undefined;
  const isRequired = named?.includes(state.template[id].key[state.local[id]]) ?? required;
  if (!selected) {
    const cells = facts.flagCells;
    return {
      isVisible: flags.visible && (cells.visible < 0 || state.solved[map[cells.visible]] === true),
      isReadOnly: flags.readOnly || (cells.readOnly >= 0 && state.solved[map[cells.readOnly]] === true),
      isDisabled: flags.disabled || (cells.disabled >= 0 && state.solved[map[cells.disabled]] === true), isRequired,
    };
  }
  return readSelectedFlags(state, id, flags, selected.flagCells, isRequired);
}
