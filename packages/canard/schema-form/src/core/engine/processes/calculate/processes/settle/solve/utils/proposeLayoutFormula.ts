import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';
import { isStale } from './isStale';
import { store } from './store';

/**
 * Advance a calculated container's equation and expose its proposal at the next layout boundary (MODEL 304).
 * @param state - Working solution.
 * @param id - Live container whose formula was reached.
 */
export function proposeLayoutFormula(state: State, id: number): void {
  if (!state.live[id]) return;
  const graph = state.template[id];
  const coordinate = state.local[id];
  const consumed = graph.readConsumed![coordinate](state, id, graph, coordinate);
  if (!isStale(state, id, consumed)) return;
  const value = graph.evaluate![coordinate](state, id, consumed, graph, coordinate);
  store(state, id, consumed, value);
  const injectionState = state.injections!;
  if (isDeepSame(value, state.stored[state.slot[id]])) return;
  const authority = {
    field: id,
    ...graph.equationDeclarations!.get(coordinate)!(state, id)!,
    rank: graph.layoutFormulaRanks!.get(coordinate)!,
  };
  if (state.kind[id] === ARRAY && isArray(value))
    (injectionState.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_ARRAY, value, authority });
  if (state.kind[id] === OBJECT && isPlainObject(value))
    (injectionState.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_OBJECT, value, authority });
}
