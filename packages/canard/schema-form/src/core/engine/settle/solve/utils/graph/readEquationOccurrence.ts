import type { Equation } from '../../types/equation';
import type { EquationOccurrence } from '../../types/equationFact';

/**
 * Name the occurrence whose outcome an attempt of an equation reports or withdraws.
 * @param equation - Bound condition, formula or flag
 * @returns The reporting pointer (a condition's or flag's host, a formula's field or virtual group),
 * the authored declaration and, for a condition bound to one type target, that target
 */
export const readEquationOccurrence = (equation: Equation): EquationOccurrence =>
  equation.kind === 'gate'
    ? { pointer: equation.rule.host, declaration: equation.rule.gate.schemaPath, target: equation.rule.rawTarget }
    : {
        pointer: equation.kind === 'flag' ? equation.rule.host : equation.rule.reportPointer,
        declaration: equation.rule.expression.schemaPath,
      };
