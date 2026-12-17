import type { Form } from '../../../../../structures/state/types/form';
import { produceOutput } from '../produceOutput';
import { proposeLayoutFormula } from '../proposeLayoutFormula';

/**
 * Propose a calculated container's layout and refresh any output this frontier can publish.
 * @param form - The current Solve.
 * @param id - The dirty container occurrence.
 * @param revision - The current Solve revision.
 */
export function drainContainerEquation(form: Form, id: number, revision: number): void {
  const template = form.template[id];
  const local = form.local[id];
  const isCalculated = template.layoutFormulas?.has(local);
  if (isCalculated) proposeLayoutFormula(form, id);
  if (!isCalculated || template.produced[local]) produceOutput(form, id, revision);
}
