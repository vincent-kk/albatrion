import type { Form } from '../../../types/form';
import { readOutput } from '../../../utils/readings/readOutput';
import { isSame } from '../../../utils/values/isSame';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { sortIndicesByMergeOrder } from '../sortIndicesByMergeOrder';

/**
 * Selects the rules of one injectTo layer (MODEL lines 266-283): a rule on a live field fires when it was not attached
 * in x_seen or its reading differs. Every rule-touched field, firing or not, takes its reading as the new injection
 * baseline.
 * @param form - The mounted form; journals and writes `seenLive` and `seenValue`, empties `ruleTouched`.
 * @returns The firing fields in merge order (declaration order).
 */
export function selectFiring(form: Form): number[] {
  const touched = form.ruleTouched;
  const firing: number[] = [];
  for (const i of sortIndicesByMergeOrder(form, touched)) {
    const id = touched[i];
    if (
      form.live[id] &&
      (!form.seenLive[id] || !isSame(form.seenValue[id], readOutput(form, id)))
    )
      firing.push(id);
    journalWrite(form, form.seenLive, id, form.seenLive[id]);
    journalWrite(form, form.seenValue, id, form.seenValue[id]);
    form.seenLive[id] = form.live[id];
    form.seenValue[id] = readOutput(form, id);
  }
  touched.length = 0;
  return firing;
}
