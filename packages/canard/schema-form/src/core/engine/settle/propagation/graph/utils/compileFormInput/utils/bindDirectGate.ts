import { GATE } from '../../../../constants/occurrenceKinds';
import type { FieldDraft } from '../../../../types/compiledForm';
import type { CompileUnit } from '../../../../types/compileUnit';
import { gateIdentity } from './compileSelectionField/gateIdentity';
import { addOccurrence } from './addOccurrence';
import { bindExpression } from './bindExpression';
import { resolveRead } from './resolveRead';
import { readDirectGate } from './readDirectGate';

/**
 * Bind a field's own decision to its resolved reads and keep its literal departure settings with the declaration.
 * @param unit - The field's graph and read resolution scope.
 * @param draft - The field's sole declaration and shape.
 * @param id - The field occurrence.
 * @param contextSlot - The form's context occurrence.
 * @returns The first read refusal, if any.
 */
export function bindDirectGate(unit: CompileUnit, draft: FieldDraft, id: number, contextSlot: number): string | undefined {
  const { g } = unit;
  const contribution = draft.selections[0];
  const replacement = contribution.inactiveValue;
  if (replacement && 'value' in replacement && replacement.value !== undefined) {
    g.hasInactiveValue[id] = true;
    g.inactiveValue[id] = replacement.value;
  }
  if (typeof contribution.unsetOnInactive === 'boolean') g.unset[id] = contribution.unsetOnInactive;
  const definition = readDirectGate(contribution);
  if (!definition || !('expression' in definition.condition)) return undefined;
  const expression = definition.condition.expression;
  const gate = addOccurrence(g, GATE, g.pointer[id], '', -1, 0);
  g.owner[gate] = id;
  g.ownGate[id] = gate;
  g.gated[gate].push(id);
  (unit.boundGateIds ??= new Map()).set(gateIdentity(definition, g.slot[id], -1), gate);
  const prerequisites = definition.prerequisites.map(({ host }) => resolveRead(unit, { climbSteps: host.climbSteps, steps: [] }, id, contextSlot, true));
  const ancestors = prerequisites.filter((at): at is number => typeof at === 'number');
  if (ancestors.length !== prerequisites.length) return 'gate';
  if (ancestors.length) g.gatePrerequisites!.set(gate, ancestors);
  return bindExpression(unit, gate, { field: id, subject: 'gate', expression }, 'active', contextSlot, ancestors);
}
