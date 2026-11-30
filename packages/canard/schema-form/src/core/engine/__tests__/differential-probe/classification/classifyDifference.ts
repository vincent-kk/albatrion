import type { Difference, ProbeForm } from '../types';
import type { DifferenceClass } from './classes';
import { classifyKnownLimit } from './classifyKnownLimit';
import { inspectForm } from './inspectForm';
import { classifyConditionalKinds } from './rules/classifyConditionalKinds';
import { classifyContextWork } from './rules/classifyContextWork';
import { classifyContainerWrites } from './rules/classifyContainerWrites';
import { classifyInitialDefaults } from './rules/classifyInitialDefaults';
import { classifyLoadProtection } from './rules/classifyLoadProtection';
import { classifyReactionWrites } from './rules/classifyReactionWrites';
import { classifyStateRules } from './rules/classifyStateRules';
import { classifyWriteHistory } from './rules/classifyWriteHistory';

/**
 * Attribute one mismatch to observable contract evidence.
 * @param form - Form supplied unchanged to both sides.
 * @param difference - Exactly one observed channel or path discrepancy.
 * @returns The first applicable causal rule, or a discrepancy needing reduction.
 */
export function classifyDifference(
  form: ProbeForm,
  difference: Difference,
): DifferenceClass {
  const evidence = inspectForm(form, difference);
  return (
    classifyReactionWrites(form, difference) ??
    classifyContextWork(evidence, difference) ??
    classifyKnownLimit(evidence, difference) ??
    classifyWriteHistory(evidence, difference) ??
    classifyInitialDefaults(evidence) ??
    classifyContainerWrites(evidence, difference) ??
    classifyConditionalKinds(evidence) ??
    classifyStateRules(evidence, difference) ??
    classifyLoadProtection(evidence, difference) ??
    'unregistered'
  );
}
