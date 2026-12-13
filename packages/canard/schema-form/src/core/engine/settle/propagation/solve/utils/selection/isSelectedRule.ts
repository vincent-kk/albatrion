import { LEAF } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { findLiveTwin } from '../../../utils/selections/findLiveTwin';
import { hasActiveFormula } from '../../../utils/selections/hasActiveFormula';
import { readSelection } from '../../../utils/selections/readSelection';

/**
 * Check eligibility of derived and presentation rules at their evaluation point.
 * @param form - The active Solve.
 * @param id - The queued conditional rule with a compiled attachment.
 * @returns Whether this occurrence's rule is attached.
 */
export function isSelectedRule(form: Form, id: number): boolean {
  if (form.kind[id] === LEAF) return hasActiveFormula(form, id);
  const graph = form.template[id];
  const local = form.local[id];
  const owner = findLiveTwin(form, form.instanceMap[id][graph.owner[local]]);
  return owner >= 0 && readSelection(form, owner)?.flagCells.includes(local) === true;
}
