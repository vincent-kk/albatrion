import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { BudgetDeclaration } from '../../../../../structures/state/types/budgetParticipant';
import type { Form } from '../../../../../structures/state/types/form';
import { assembleBudgetParticipants } from '../../../utils/budget/assembleBudgetParticipants';
import { decide } from '../decide';
import { markBoxesUp } from './markBoxesUp';
import { readLoopParticipant } from './readLoopParticipant';

/**
 * Ends an exhausted loop run (MODEL 224): restores the last complete sweep and records the members as they were
 * when the run exhausted its budget.
 * @param form - The mounted form; writes `solved` of the restored derived fields, the gates' decisions through
 * `decide`, and `error`.
 * @param ids - The component's members in sweep order.
 * @param complete - Each member's `solved` after the last complete sweep, by index of `ids`.
 * @param declarations - The bound declarations at attempted charges. Cells never charged have no entry.
 * @param isBox - The component's produced containers.
 * @param dirty - The containers marked for rebuilding; gains those above a restored member.
 */
export function restoreComplete(
  form: Form,
  ids: number[],
  complete: unknown[],
  declarations: readonly (BudgetDeclaration | undefined)[],
  isBox: Set<number>,
  dirty: Set<number>,
) {
  const participants = ids.flatMap((id, index) => {
    const declaration = declarations[index];
    return declaration === undefined ? [] : readLoopParticipant(form, id, declaration);
  });
  for (let idsIndex = 0; idsIndex < ids.length; idsIndex++) {
    if (form.kind[ids[idsIndex]] === GATE) decide(form, ids[idsIndex], complete[idsIndex] === true);
    else if (!Object.is(form.solved[ids[idsIndex]], complete[idsIndex])) {
      form.solved[ids[idsIndex]] = complete[idsIndex];
      markBoxesUp(form, isBox, dirty, ids[idsIndex]);
    }
  }
  form.error = assembleBudgetParticipants(participants, form.error ?? undefined);
}
