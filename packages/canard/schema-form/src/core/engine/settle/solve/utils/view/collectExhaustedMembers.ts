import type { InstanceId } from '../../../types/address';
import type { BudgetFailure } from '../../../types/settlementFailure';
import type { Equation } from '../../types/equation';

/**
 * Name exhausted declaration occurrences by their allocated owners.
 * @param equations - Members of exhausted components in declaration order
 * @param instances - Current bound lifetimes by canonical data pointer
 * @returns Budget participants with authored locations
 */
export const collectExhaustedMembers = (
  equations: readonly Equation[],
  instances: Pick<ReadonlyMap<string, InstanceId>, 'get'>,
): Extract<BudgetFailure, { kind: 'loop' }>['members'] =>
  equations.flatMap((equation) => {
    const pointer =
      equation.kind === 'derived' ? equation.rule.pointer : equation.rule.host;
    const schemaPath =
      equation.kind === 'gate'
        ? equation.rule.gate.schemaPath
        : equation.rule.expression.schemaPath;
    const instance = instances.get(pointer);
    return instance === undefined
      ? []
      : [{ instance, declaration: schemaPath, schemaPath, dataPath: pointer }];
  });
