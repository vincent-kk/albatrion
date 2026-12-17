import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { BudgetDeclaration } from '../../../../../structures/state/types/budgetParticipant';
import type { Form } from '../../../../../structures/state/types/form';
import { formatReactionPath } from '../../../../../structures/state/utils/address/formatReactionPath';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import type { ParticipantCoordinates } from '../../../utils/budget/assembleBudgetParticipants';

/**
 * Name a loop participant using its charged declaration (MODEL 224). An inactive derived field is outside the
 * admitted layout (MODEL 110), while a gate remains a decision in the sweep (MODEL 222).
 * @param form - The detection layout before restoring the last complete sweep.
 * @param id - The charged equation occurrence.
 * @param declaration - The authored rule recorded by the attempted charge.
 * @returns A charged member still eligible at detection, when present.
 */
export function readLoopParticipant(form: Form, id: number, declaration: BudgetDeclaration): readonly ParticipantCoordinates[] {
  const isGate = form.kind[id] === GATE;
  if (!isGate && !form.live[id]) return [];
  const host = isGate ? form.instanceMap[id][form.template[id].owner[form.local[id]]] : id;
  return [[formatReactionPath(readTypedPath(form, host)), declaration]];
}
