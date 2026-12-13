import type { Form } from '../../../types/form';
import { hasOutputKey } from '../../../utils/values/hasOutputKey';
import { isSameOutput } from '../../../utils/values/isSameOutput';

/**
 * Refresh values at existing positions or keys. Omission preserves the declared place for a reappearing key.
 * @param form - Form holding the kids' solved values and placement.
 * @param twin - Container whose shape still matches the full output.
 * @param kids - Child occurrences reached by the rebuild walk.
 * @returns True if at least one placed value differs from its previous value.
 */
export function patchTwin(form: Form, twin: Record<string, unknown> | unknown[], kids: readonly number[]): boolean {
  let changed = false;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    const value = form.placeChild[k](form, k);
    if (Array.isArray(twin)) {
      const position = form.pos[form.slot[k]];
      changed ||= !isSameOutput(twin[position], value);
      twin[position] = value;
    } else {
      const key = form.tmpl[k].key[form.local[k]];
      const previous = twin[key];
      changed ||= !isSameOutput(previous, value);
      if ((previous !== undefined || hasOutputKey(twin, key)) !== (value !== undefined))
        Object.defineProperty(twin, key, { value, enumerable: value !== undefined, configurable: true, writable: true });
      else twin[key] = value;
    }
  }
  return changed;
}
