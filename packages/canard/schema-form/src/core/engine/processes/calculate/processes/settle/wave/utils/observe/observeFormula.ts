import { isSameValueZero } from '@winglet/common-utils/lib';

import {
  FACT_EXPRESSION,
  FACT_THREW_AT,
  FACT_VALUES,
  FACT_WATCH,
  NEVER_THREW,
} from '../../../../../structures/graph/constants/formulaFacts';
import type { State } from '../../../../../structures/state/types/state';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';
import { THREW } from '../../../constants/threw';
import { isRequest } from '../../../utils/equations/evaluate/isRequest';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { forgetFormula } from '../../../utils/queue/forgetFormula';
import { keepPending } from '../decision/keepPending';
import { tuplesAgree } from '../decision/tuplesAgree';
import { hasOwnReading } from './hasOwnReading';
import { alignWatched } from './observeFormula/alignWatched';

/** What the formulas of a wave found so far. */
export interface FormulaWave {
  /** The fields whose formula gave a value, each with it. */
  readonly derivedValues: [id: number, value: unknown][];
  /** Whether some observation changed. */
  hasChanged: boolean;
}

/**
 * Compare the facts a formula reads now with those it read last and run it when they differ, or when it threw in an earlier
 * operation. The first observation of a field that has a value only remembers the facts: the value came with the field and
 * stays until a fact changes.
 * @param state - The state at the start of a wave; stores the observation, journaled.
 * @param id - The field of a reached formula; one that is not live observes nothing.
 * @param wave - Gains the field and the value it asks for, and notes a changed observation.
 */
export function observeFormula(
  state: State,
  id: number,
  wave: FormulaWave,
): void {
  if (!state.live[id]) return;
  const graph = state.template[id];
  const local = state.local[id];
  const slot = state.slot[id];
  if (graph.selectedRules?.has(local) && !hasActiveFormula(state, id)) {
    if (forgetFormula(state, slot)) wave.hasChanged = true;
    return;
  }
  const facts = graph.readConsumed![local](state, id, graph, local);
  const last = state.key[slot];
  const threwAt = last?.[FACT_THREW_AT];
  // Another expression runs whatever it reads, and so does one that threw in an earlier operation.
  let known =
    last?.[FACT_EXPRESSION] === facts[FACT_EXPRESSION] &&
    (threwAt === NEVER_THREW || threwAt === state.operation)
      ? last
      : undefined;
  if (known && known[FACT_WATCH] !== facts[FACT_WATCH])
    known = alignWatched(state, id, known, facts);
  const isKnown =
    known &&
    tuplesAgree(state.work, facts, known, isSameValueZero, FACT_VALUES);
  if (isKnown && known === last) return;
  journalWrite(state, 'key', slot);
  state.key[slot] = facts;
  if (isKnown) {
    facts[FACT_THREW_AT] = threwAt;
    return;
  }
  state.work.restlessRules.push(id);
  wave.hasChanged = true;
  if (!last && hasOwnReading(state, id)) return;
  const result = keepPending(
    state,
    id,
    graph.evaluate![local](state, id, facts, graph, local),
  );
  if (result === THREW) facts[FACT_THREW_AT] = state.operation;
  else if (isRequest(result)) wave.derivedValues.push([id, result]);
}
