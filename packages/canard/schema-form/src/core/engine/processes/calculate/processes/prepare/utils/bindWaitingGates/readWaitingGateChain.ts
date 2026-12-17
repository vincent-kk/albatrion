import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { SelectionContribution, SelectionPlan } from '../../../../structures/graph/types/selection';

/**
 * Collect this field's gate coordinates and its template-local ancestors' read gates (MODEL 253).
 * @param graph - The compiled template.
 * @param id - The field whose value or default can depend on these gates.
 * @returns The read and default gate sequences, or undefined when neither has any gates.
 */
export function readWaitingGateChain(graph: Graph, id: number) {
  const read: number[] = [];
  const withDefault: number[] = [];
  const plan = graph.selections?.get(id);
  for (const contribution of plan?.contributions ?? EMPTY_LIST) {
    const coordinates = contribution.gates.map(({ occurrence }) => occurrence);
    const affectsRead = affectsWaitingRead(plan!, contribution);
    if (affectsRead) read.push(...coordinates);
    if (affectsRead || contribution.input.default !== undefined) withDefault.push(...coordinates);
  }
  const own = graph.ownGate[id];
  const inherited = graph.waitingGates?.get(graph.parent[id])?.read ?? EMPTY_LIST;
  const fixed = [...(own >= 0 ? [own] : EMPTY_LIST), ...(graph.branchGates[id] ?? EMPTY_LIST), ...inherited];
  if (withDefault.length || fixed.length)
    return { read: [...read, ...fixed], withDefault: [...withDefault, ...fixed] };
  return undefined;
}

/** Locate contributions that can change liveness, an accepted kind or the derived value. */
function affectsWaitingRead(plan: SelectionPlan, { input }: SelectionContribution): boolean {
  return plan.affectsLiveness && input.role === DECLARATION_ROLE_DECLARATION
    || input.kinds?.explicit === true && !input.admissionOnly
    || input.derived !== undefined;
}
