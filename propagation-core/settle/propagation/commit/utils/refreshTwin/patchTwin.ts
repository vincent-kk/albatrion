import type { Form } from '../../../types/form';
import { placeChild } from '../../../utils/readings/placeChild';
import { isSameOutput } from '../../../utils/values/isSameOutput';
import { setOwnKey } from '../../../utils/values/setOwnKey';

/**
 * Refresh values at existing positions or keys without changing the twin's shape.
 * @param form - Form holding the kids' solved values and placement.
 * @param twin - Container whose shape still matches the full output.
 * @param kids - Child occurrences reached by the rebuild walk.
 * @returns True if at least one placed value differs from its previous value.
 */
export function patchTwin(form: Form, twin: Record<string, unknown> | unknown[], kids: readonly number[]): boolean {
  let changed = false;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    const value = placeChild(form, k);
    if (Array.isArray(twin)) {
      const position = form.pos[k];
      changed ||= !isSameOutput(twin[position], value);
      twin[position] = value;
    } else if (value !== undefined) {
      const key = form.tmpl[k].key[form.local[k]];
      changed ||= !isSameOutput(twin[key], value);
      setOwnKey(twin, key, value);
    }
  }
  return changed;
}
