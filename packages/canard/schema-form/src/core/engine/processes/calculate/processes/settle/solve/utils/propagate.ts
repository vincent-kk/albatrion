import type { Form } from '../../../../structures/state/types/form';
import { reliveSourceChildren } from './reliveSourceChildren';
import { drainReachedEquations } from './drainReachedEquations';
import { flushLayoutProposals } from './flushLayoutProposals';

/**
 * Settle dirty equations and admit each completed recursive frontier (MODEL 304–306).
 * @param form - The mounted form with its propagation queue filled.
 */
export function propagate(form: Form) {
  if (form.injections) form.injections.extentChanges = undefined;
  do {
    if (form.graph.hasSourceDependentLayout) reliveSourceChildren(form);
    drainReachedEquations(form);
  } while (form.injections?.layoutProposals?.size && flushLayoutProposals(form));
}
