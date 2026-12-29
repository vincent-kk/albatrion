import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { hasSeveralTypes } from '../../../../../structures/state/utils/selections/hasSeveralTypes';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Take one step of a path below an address. The type that shows takes it, and where that type offers no field the rest of the
 * path lies in its value. While none of several types shows, the value kept there decides what the step means. An address of
 * one type leaves no choice, so its rows and fields are followed while they are hidden.
 * @param form - The form.
 * @param id - An occurrence at the address.
 * @param step - A name or a position.
 * @returns The occurrence one step below, or undefined where the way through the fields ends.
 */
export function takeStep(
  form: FormReading,
  id: number,
  step: string | number,
): number | undefined {
  const live = findLiveTwin(form, id);
  if (live >= 0) return readField(form, live, step);
  return hasSeveralTypes(form, id) ? undefined : readField(form, id, step);
}
/** Read the row of a list or the declared field of an object. */
function readField(
  form: FormReading,
  id: number,
  step: string | number,
): number | undefined {
  if (form.kind[id] === ARRAY)
    return typeof step === 'number' && step < form.members[id]
      ? form.items[id]?.[step]
      : undefined;
  if (form.kind[id] !== OBJECT) return undefined;
  const [child] =
    form.contentTemplate[id].childByKey[form.contentLocal[id]]!.get(
      String(step),
    ) ?? [];
  return child === undefined ? undefined : form.contentMap[id][child];
}
