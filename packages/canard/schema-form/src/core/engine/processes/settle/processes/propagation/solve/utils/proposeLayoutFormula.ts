import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';
import { isStale } from './isStale';
import { store } from './store';

/**
 * Advance a calculated container's equation and expose its proposal at the next layout boundary (MODEL 304).
 * @param form - Working solution.
 * @param id - Live container whose formula was reached.
 */
export function proposeLayoutFormula(form: Form, id: number): void {
  if (!form.live[id]) return;
  const graph = form.template[id];
  const coordinate = form.local[id];
  const consumed = graph.readConsumed![coordinate](form, id, graph, coordinate);
  if (!isStale(form, id, consumed)) return;
  const value = graph.evaluate![coordinate](form, id, consumed, graph, coordinate);
  store(form, id, consumed, value);
  const state = form.injections!;
  if (isDeepSame(value, form.stored[form.slot[id]])) return;
  const authority = {
    field: id,
    ...graph.equationDeclarations!.get(coordinate)!(form, id)!,
    rank: graph.layoutFormulaRanks!.get(coordinate)!,
  };
  if (form.kind[id] === ARRAY && isArray(value))
    (state.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_ARRAY, value, authority });
  if (form.kind[id] === OBJECT && isPlainObject(value))
    (state.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_OBJECT, value, authority });
}
