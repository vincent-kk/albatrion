import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../../structures/state/types/formReading';

/** Read the row of a list or the declared field of an object. */
export function readField(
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
