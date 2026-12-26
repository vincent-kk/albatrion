import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import {
  ACTIVE_CONTROL_SCHEMA_SUFFIX,
  CONDITION_EXPRESSION_KEY,
  READ_INPUT_CONTEXT_KEY,
} from '../../../constants/gateCondition';
import { readGateAncestor } from './readGateAncestor';

/**
 * Check that a field's conditions are direct active expressions on the field or its actual ancestors.
 * @param unit - The field's compilation unit.
 * @param parent - Its parent in the unit, before the field has an occurrence.
 * @param contribution - Its single declaration.
 * @returns Whether any gate or prerequisite lies outside this direct activation model.
 */
export function readUnsupportedGate(unit: CompileUnit, parent: number, contribution: ContributionInput): boolean {
  const { gates } = contribution;
  return gates.some((gate, index) => {
    if (gate.negated || gate.host.group !== undefined || !(CONDITION_EXPRESSION_KEY in gate.condition) || !gate.condition.expression.exhaustive) return true;
    const steps = gate.host.climbSteps;
    if (steps === 0) {
      if (gate.schemaPath !== contribution.schemaPath + ACTIVE_CONTROL_SCHEMA_SUFFIX) return true;
      if (parent < 0 && !unit.parent && !gate.condition.expression.reads.some((read) => READ_INPUT_CONTEXT_KEY in read)) return true;
    } else {
      const ancestor = readGateAncestor(unit, parent, steps);
      if (!ancestor || ancestor.schemaPath !== gate.schemaPath || ancestor.condition !== gate.condition &&
        (!(CONDITION_EXPRESSION_KEY in ancestor.condition) || ancestor.condition.expression !== gate.condition.expression)) return true;
    }
    return gate.prerequisites.some((required) => !gates.slice(0, index).includes(required));
  });
}
