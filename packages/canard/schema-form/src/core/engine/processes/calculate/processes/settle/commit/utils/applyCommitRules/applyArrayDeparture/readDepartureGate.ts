import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { State } from '../../../../../../structures/state/types/state';
import { isWithin } from '../../../../../../structures/state/utils/address/isWithin';
import { invokeGuard } from '../../../../utils/selections/invokeGuard';
import { matchesGate } from '../../../../../../structures/state/utils/selections/matchesGate';
import { readDepartureFact } from './readDepartureGate/readDepartureFact';
import { readPriorCell } from './readDepartureGate/readPriorCell';

/**
 * Read a decision as of the previous commit with the newly created member empty.
 * @param state - The state still holding the preceding publications.
 * @param member - The outermost newly created member.
 * @param id - The condition whose decision is needed.
 * @param decisions - Decisions already evaluated for the empty member during this installation.
 * @returns The gate decision, or undefined when a selected condition contributes neither polarity.
 */
export function readDepartureGate(state: State, member: number, id: number, decisions: Map<number, unknown>): unknown {
  const graph = state.template[id];
  const local = state.local[id];
  const instance = state.instanceMap[id];
  if (!isWithin(state, instance[0], member)) return readPriorCell(state, state.solved, id);
  if (decisions.has(id)) return decisions.get(id);
  const readGate = (gate: number) => readDepartureGate(state, member, gate, decisions);
  const readFact = (read: number) => readDepartureFact(state, member, instance[read], readGate);
  const bound = graph.boundGates?.get(local);
  let decision: boolean | undefined;
  try {
    if (bound?.prerequisites.some((gate) => !matchesGate(state, instance, gate, readGate)))
      decision = undefined;
    else if (bound && GUARD_CONDITION_KEY in bound.input.condition)
      decision = invokeGuard(state.guard, bound.input, bound.reads.map(readFact));
    else if (!graph.gatePrerequisites?.get(local)?.some((read) => readFact(read) !== true)) {
      const view: unknown[] = [];
      for (const read of graph.reads[local]) view[read] = readFact(read);
      decision = Boolean(graph.formula[local]!(view));
    } else decision = false;
  } catch {
    decision = bound ? undefined : false;
  }
  decisions.set(id, decision);
  return decision;
}
