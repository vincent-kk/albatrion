import { comparePosition } from './comparePosition';
import { type Declaration, declarations } from './declarations';
import { type FlagDeclaration, bindFlags } from './declarations/bindFlags';
import type { Field } from './types';

/** A bound equation of the relation: a gate, a formula, or a flag expression, which is a sink. */
export type Equation = Declaration | FlagDeclaration;

/**
 * Bind every equation of a layout: the gate and formula declarations and the flag expressions.
 * @param fields - Known field occurrences, live or inactive.
 * @returns Equations by declaration order, then array position.
 */
export function equations(fields: Field[]): Equation[] {
  return [...declarations(fields), ...bindFlags(fields)].sort(
    (a, b) =>
      a.order - b.order || comparePosition(a.field.position, b.field.position),
  );
}
