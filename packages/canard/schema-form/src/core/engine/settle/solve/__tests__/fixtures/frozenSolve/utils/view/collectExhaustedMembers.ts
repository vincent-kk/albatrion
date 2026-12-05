// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { InstanceId } from '../../../../../../types/address';
import type { BudgetFailure } from '../../../../../../types/settlementFailure';
import type { Equation } from '../../../../../types/equation';

/**
 * Name exhausted declaration occurrences by their allocated owners.
 * @param equations - Members of exhausted components in declaration order
 * @param instances - Current bound lifetimes by canonical data pointer
 * @returns Budget participants with authored locations
 */
export const collectExhaustedMembers = (
  equations: readonly Equation[],
  instances: ReadonlyMap<string, InstanceId>,
): Extract<BudgetFailure, { kind: 'loop' }>['members'] =>
  equations.flatMap((equation) => {
    const pointer =
      equation.kind === 'gate' ? equation.rule.host : equation.rule.pointer;
    const schemaPath =
      equation.kind === 'gate'
        ? equation.rule.gate.schemaPath
        : equation.rule.expression.schemaPath;
    const instance = instances.get(pointer);
    return instance === undefined
      ? []
      : [{ instance, declaration: schemaPath, schemaPath, dataPath: pointer }];
  });
