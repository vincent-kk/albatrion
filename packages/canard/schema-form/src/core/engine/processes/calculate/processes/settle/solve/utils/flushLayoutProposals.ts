import {
  BUDGET_PHASE_MATERIALIZE,
  OPERATION_REPORT_BUDGET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  ADMISSION_REFUSED_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/graph/constants/admission';

import {
  BUDGET_CAUSE_LINEAGE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Form } from '../../../../structures/state/types/form';
import { formatReactionPath } from '../../../../structures/state/utils/address/formatReactionPath';
import { readRefusedParticipants } from '../../utils/budget/readRefusedParticipants';
import { admitReactionLayer } from '../../utils/budget/admitReactionLayer';
import { installLayoutProposal } from './flushLayoutProposals/utils/installLayoutProposal';
import { readPendingLayouts } from './flushLayoutProposals/utils/readPendingLayouts';
import { refuseExhaustedExtent } from './flushLayoutProposals/utils/refuseExhaustedExtent';
import { queueRefusedLayouts } from './flushLayoutProposals/utils/queueRefusedLayouts';

/**
 * Admit the entire currently exposed calculation frontier against I1's pre-layer ledger (MODEL 304–306).
 * @param form - The working layout after the reached equations settled.
 * @returns True when the installed extents expose another equation sweep.
 */
export function flushLayoutProposals(form: Form): boolean {
  const state = form.injections;
  const proposals = state?.layoutProposals;
  if (!state || !proposals?.size || form.error) return false;
  const pending = readPendingLayouts(form, proposals);
  if (refuseExhaustedExtent(form, pending)) return false;
  const free = pending.filter(({ requests }) => requests.length === 0);
  if (free.length) {
    for (const { id, proposal, inherited } of free) {
      if (proposals.get(id) !== proposal || !form.live[id]) continue;
      proposals.delete(id);
      installLayoutProposal(form, id, proposal, inherited);
    }
    return free.length > 0;
  }
  const requests = pending.flatMap(({ requests }) => requests);
  const admission = admitReactionLayer(state.ledger, requests, form.layer++);
  if (ADMISSION_REFUSED_KEY in admission) {
    const participants = readRefusedParticipants(admission.refused, formatReactionPath);
    state.budget = { kind: OPERATION_REPORT_BUDGET, phase: BUDGET_PHASE_MATERIALIZE, cause: BUDGET_CAUSE_LINEAGE, participants };
    form.error = participants;
    queueRefusedLayouts(form);
    return false;
  }
  proposals.clear();
  let offset = 0;
  for (const { id, proposal, requests: charges } of pending) {
    installLayoutProposal(form, id, proposal, admission.charges[offset], true);
    offset += charges.length;
  }
  return true;
}
