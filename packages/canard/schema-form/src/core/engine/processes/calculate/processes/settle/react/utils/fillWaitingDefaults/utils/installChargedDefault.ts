import {
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  ADMISSION_REFUSED_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import {
  BUDGET_CAUSE_LINEAGE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { BudgetDeclaration } from '../../../../../../structures/state/types/budgetParticipant';
import type { Form } from '../../../../../../structures/state/types/form';
import { formatReactionPath } from '../../../../../../structures/state/utils/address/formatReactionPath';
import { readTypedPath } from '../../../../../../structures/state/utils/address/readTypedPath';
import { admitReactionLayer } from '../../../../utils/budget/admitReactionLayer';
import { readRefusedParticipants } from '../../../../utils/budget/readRefusedParticipants';
import { fundSolveBirths } from '../../../../utils/budget/fundSolveBirths';
import { BudgetError } from '../../../../utils/errors/BudgetError';
import { installAt } from '../../../../utils/install/installAt';

/**
 * Admit one default, then install its supplied data without charging materializations (MODEL 287–306).
 * @param form - The completed pre-default solution and settlement ledger.
 * @param id - The default's field instance.
 * @param value - The selected declaration's default.
 * @param declaration - The default's bound authored coordinate.
 * @throws BudgetError when this firing cannot be admitted.
 */
export function installChargedDefault(form: Form, id: number, value: unknown, declaration: BudgetDeclaration): void {
  const state = form.injections!;
  const path = readTypedPath(form, id);
  const sourcePath = formatReactionPath(path);
  const request = { owner: id, path, ...declaration, rank: 0, inherited: state.ancestry.get(id) };
  const admission = admitReactionLayer(state.ledger, [request], form.layer++);
  if (ADMISSION_REFUSED_KEY in admission) {
    const participants = readRefusedParticipants(admission.refused, formatReactionPath);
    form.error = participants;
    state.budget = { kind: OPERATION_REPORT_BUDGET, phase: 'default', cause: BUDGET_CAUSE_LINEAGE, participants };
    throw new BudgetError();
  }
  const charge = admission.charges[0];
  state.writeAncestry = charge;
  try {
    installAt(form, id, value, false, { sourcePath, schemaPath: declaration.schemaPath });
  } finally {
    state.writeAncestry = undefined;
  }
  state.solveAncestry = charge;
  fundSolveBirths(form, charge);
}
