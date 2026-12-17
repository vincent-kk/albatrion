import type { Form } from '../../../../../structures/state/types/form';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Read a resolved selection argument from its current owner.
 * @param form - The active Solve.
 * @param id - The resolved occurrence at the input address.
 * @param raw - Whether the condition reads the target's admitted source.
 * @returns The live address's raw or solved value.
 */
export function readGateFact(form: Form, id: number, raw: boolean): unknown {
  const graph = form.template[id];
  const field = graph.selections?.has(form.local[id]) ? findLiveTwin(form, id) : id;
  if (field < 0) return undefined;
  if (raw) return form.live[field] ? form.stored[form.slot[field]] : undefined;
  return readOutput(form, field);
}
