import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { FieldFacts } from '../../../../../structures/graph/types/compiledForm';
import type { Form } from '../../../../../structures/state/types/form';

/** Join selected flag results with their static values (MODEL 116). */
export function readSelectedFlags(form: Form, map: number[], flags: FieldFacts['flags'], cells: readonly number[], isRequired: boolean) {
  let { visible, readOnly, disabled } = flags;
  const names = form.template[map[0]].flagNames;
  for (const cell of cells) {
    const name = names?.get(cell);
    const decision = form.solved[map[cell]];
    if (name === CONTROL_KEY.visible && decision === false) visible = false;
    if (name === CONTROL_KEY.readOnly && decision === true) readOnly = true;
    if (name === CONTROL_KEY.disabled && decision === true) disabled = true;
  }
  return { isVisible: visible, isReadOnly: readOnly, isDisabled: disabled, isRequired };
}
