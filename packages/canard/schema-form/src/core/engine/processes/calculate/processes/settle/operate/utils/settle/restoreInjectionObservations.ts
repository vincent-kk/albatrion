import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';

/**
 * Drop uncommitted reaction writes and update observed reads from a restored checkpoint.
 * @param form - The form after checkpoint selection.
 * @param observations - Handler coordinates observed before the failed reactions, if any.
 */
export function restoreInjectionObservations(form: Form, observations?: readonly number[]): void {
  if (form.injections) form.injections.applied.length = 0;
  if (observations) {
    for (const id of observations) {
      form.seenLive[id] = form.live[id];
      form.seenValue[id] = form.kind[form.parent[id]] === ARRAY ? form.placeChild[id](form, id) : readOutput(form, id);
    }
  }
}
