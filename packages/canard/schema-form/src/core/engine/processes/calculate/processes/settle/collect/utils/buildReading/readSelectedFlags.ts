import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { FieldFacts } from '../../../../../structures/graph/types/compiledGraph';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Join selected flag results with their static values.
 * @param state - The settled state.
 * @param id - The field.
 * @param flags - The static values of the selected declarations.
 * @param cells - The flag rules of the selected declarations, in the template of the field.
 * @param isRequired - The required mark, passed through.
 */
export function readSelectedFlags(state: State, id: number, flags: FieldFacts['flags'], cells: readonly number[], isRequired: boolean) {
  let { visible, readOnly, disabled } = flags;
  const map = state.instanceMap[id];
  const names = state.template[id].flagNames;
  for (const cell of cells) {
    const name = names?.get(cell);
    const decision = state.solved[map[cell]];
    if (name === CONTROL_KEY.visible && decision === false) visible = false;
    if (name === CONTROL_KEY.readOnly && decision === true) readOnly = true;
    if (name === CONTROL_KEY.disabled && decision === true) disabled = true;
  }
  return { isVisible: visible, isReadOnly: readOnly, isDisabled: disabled, isRequired };
}
