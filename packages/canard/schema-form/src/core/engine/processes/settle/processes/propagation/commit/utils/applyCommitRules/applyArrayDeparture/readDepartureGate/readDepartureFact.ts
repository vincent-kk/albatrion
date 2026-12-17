import { GATE } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../../../structures/state/types/form';
import { isWithin } from '../../../../../../../structures/state/utils/address/isWithin';
import { readPriorCell } from './readPriorCell';

/**
 * Read an external input from its published layout, with absence inside the new member.
 * @param form - The form still holding the preceding publications.
 * @param member - The outermost newly created member.
 * @param id - The input occurrence, when the declaration names one.
 * @param readGate - The decision reader for inputs that are gates.
 * @returns The input fact at the preceding publication.
 */
export function readDepartureFact(form: Form, member: number, id: number | undefined, readGate: (id: number) => unknown): unknown {
  if (id === undefined) return undefined;
  if (form.kind[id] === GATE) return readGate(id);
  if (isWithin(form, form.instanceMap[id][0], member)) return undefined;
  const graph = form.template[id];
  const plan = graph.selections?.get(form.local[id]);
  if (!plan) return form.readView[id](form, id, form.published[id]);
  const field = plan.twins.find((twin) => readPriorCell(form, form.live, form.instanceMap[id][twin]));
  if (field === undefined) return undefined;
  const selected = form.instanceMap[id][field];
  return form.readView[selected](form, selected, form.published[selected]);
}
