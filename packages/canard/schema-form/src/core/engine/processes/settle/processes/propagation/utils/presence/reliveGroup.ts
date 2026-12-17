import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import { hasNullContainerSource } from '../../../../structures/state/utils/readings/hasNullContainerSource';
import { recordFlip } from './relive/recordFlip';
import type { Form } from '../../../../structures/state/types/form';
import { listChanged } from '../cells/listChanged';
import { markRuleTouched } from '../queue/markRuleTouched';
import { isEligible } from './isEligible';
import { journalWrite } from '../journal/journalWrite';

/**
 * Follow a change of a virtual group's liveness: it is live while its owner is and its active gate (if declared)
 * holds. A change is journaled and listed for the commit, and a group with an injection handler is marked touched.
 *
 * @param form - the mounted form; writes `live` and the commit list.
 * @param occurrence - a virtual group occurrence id.
 */
export function reliveGroup(form: Form, occurrence: number) {
  const parent = form.parent[occurrence];
  const on = form.live[parent] && form.kind[parent] === OBJECT && !hasNullContainerSource(form, parent) &&
    isEligible(form, form.template[occurrence], form.local[occurrence], form.instanceMap[occurrence]);
  if (on === form.live[occurrence]) return;
  if (form.graph.hasSourceDependentLayout) recordFlip(form, occurrence, on);
  else {
    journalWrite(form, form.live, occurrence, form.live[occurrence]);
    form.live[occurrence] = on;
  }
  listChanged(form, occurrence);
  if (form.template[occurrence].injectionRules?.has(form.local[occurrence])) markRuleTouched(form, occurrence);
}
