import type { ContributionInput } from '../../../../../types/engineContract/formInput';
import type { CompileUnit } from '../../../../types/compileUnit';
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
    if (gate.negated || gate.host.group !== undefined || !('expression' in gate.condition) || !gate.condition.expression.exhaustive) return true;
    const steps = gate.host.climbSteps;
    if (steps === 0) {
      if (gate.schemaPath !== contribution.schemaPath + '/controls/active') return true;
      if (parent < 0 && !unit.parent && !gate.condition.expression.reads.some((read) => 'context' in read)) return true;
    } else {
      const ancestor = readGateAncestor(unit, parent, steps);
      if (!ancestor || ancestor.schemaPath !== gate.schemaPath || ancestor.condition !== gate.condition &&
        (!('expression' in ancestor.condition) || ancestor.condition.expression !== gate.condition.expression)) return true;
    }
    return gate.prerequisites.some((required) => !gates.slice(0, index).includes(required));
  });
}
