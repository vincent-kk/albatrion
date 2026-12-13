import type { FieldFacts } from '../../../../../types/compiledForm';
import type { Form } from '../../../../../types/form';

/** Join selected flag results with their static values (MODEL 116). */
export function readSelectedFlags(form: Form, map: number[], flags: FieldFacts['flags'], cells: readonly number[], isRequired: boolean) {
  let { visible, readOnly, disabled } = flags;
  const names = form.template[map[0]].flagNames;
  for (const cell of cells) {
    const name = names?.get(cell);
    const decision = form.solved[map[cell]];
    if (name === 'visible' && decision === false) visible = false;
    if (name === 'readOnly' && decision === true) readOnly = true;
    if (name === 'disabled' && decision === true) disabled = true;
  }
  return { isVisible: visible, isReadOnly: readOnly, isDisabled: disabled, isRequired };
}
