import { OBJECT } from '../../constants/occurrenceKinds';
import { hasNullContainerSource } from '../readings/hasNullContainerSource';
import { recordFlip } from './relive/recordFlip';
import type { Form } from '../../types/form';
import { listChanged } from '../cells/listChanged';
import { markRuleTouched } from '../queue/markRuleTouched';
import { isEligible } from './isEligible';
import { journalWrite } from '../journal/journalWrite';

/**
 * Follow a change of a virtual group's liveness: it is live while its owner is and its active gate (if declared)
 * holds. A change is journaled and listed for the commit, and a group with an injection handler is marked touched.
 *
 * @param form - the mounted form; writes `live` and the commit list.
 * @param v - a virtual group occurrence id.
 */
export function reliveGroup(form: Form, v: number) {
  const parent = form.parent[v];
  const on = form.live[parent] && form.kind[parent] === OBJECT && !hasNullContainerSource(form, parent) &&
    isEligible(form, form.tmpl[v], form.local[v], form.inst[v]);
  if (on === form.live[v]) return;
  if (form.graph.hasSourceDependentLayout) recordFlip(form, v, on);
  else {
    journalWrite(form, form.live, v, form.live[v]);
    form.live[v] = on;
  }
  listChanged(form, v);
  if (form.tmpl[v].injectionRules?.has(form.local[v])) markRuleTouched(form, v);
}
