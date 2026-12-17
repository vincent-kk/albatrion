import { readSelectedFlags } from './readSelectedFlags';
import type { Reading } from '../../../../../structures/contract/types/formEngine';
import type { FieldFacts } from '../../../../../structures/graph/types/compiledForm';
import type { Form } from '../../../../../structures/state/types/form';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Read the field's joined presentation controls and its parent's selected required names.
 * @param form - The settled form.
 * @param id - The live occurrence.
 * @param facts - The fixed declaration for this type.
 * @param selected - The current selection when the declaration is conditional.
 * @param required - The mark of this binding when no selected parent supplies one.
 * @returns The four presentation members of its reading.
 */
export function readPresentation(form: Form, id: number, facts: FieldFacts, selected: SelectedFacts | undefined, required: boolean):
  Pick<Reading, 'isVisible' | 'isReadOnly' | 'isDisabled' | 'isRequired'> {
  const map = form.instanceMap[id];
  const flags = selected?.flags ?? facts.flags;
  const parent = form.parent[id];
  const named = parent >= 0 && form.template[parent].selections?.has(form.local[parent]) ? readSelection(form, parent)?.requiredNames : undefined;
  const isRequired = named?.includes(form.template[id].key[form.local[id]]) ?? required;
  if (!selected) {
    const cells = facts.flagCells;
    return {
      isVisible: flags.visible && (cells.visible < 0 || form.solved[map[cells.visible]] === true),
      isReadOnly: flags.readOnly || (cells.readOnly >= 0 && form.solved[map[cells.readOnly]] === true),
      isDisabled: flags.disabled || (cells.disabled >= 0 && form.solved[map[cells.disabled]] === true), isRequired,
    };
  }
  return readSelectedFlags(form, map, flags, selected.flagCells, isRequired);
}
