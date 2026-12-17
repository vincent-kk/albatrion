import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { BudgetDeclaration } from '../../../../../structures/state/types/budgetParticipant';
import type { State } from '../../../../../structures/state/types/state';
import { formatReactionPath } from '../../../../../structures/state/utils/address/formatReactionPath';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import type { ParticipantCoordinates } from '../../../utils/budget/assembleBudgetParticipants';

/**
 * Name a loop participant using its charged declaration (MODEL 224). An inactive derived field is outside the
 * admitted layout (MODEL 110), while a gate remains a decision in the sweep (MODEL 222).
 * @param state - The detection layout before restoring the last complete sweep.
 * @param id - The charged equation occurrence.
 * @param declaration - The authored rule recorded by the attempted charge.
 * @returns A charged member still eligible at detection, when present.
 */
export function readLoopParticipant(state: State, id: number, declaration: BudgetDeclaration): readonly ParticipantCoordinates[] {
  const isGate = state.kind[id] === GATE;
  if (!isGate && !state.live[id]) return [];
  const host = isGate ? state.instanceMap[id][state.template[id].owner[state.local[id]]] : id;
  return [[formatReactionPath(readTypedPath(state, host)), declaration]];
}
