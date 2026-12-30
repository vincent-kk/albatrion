import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import {
  K_ARRAY,
  K_OBJECT,
} from '../../../../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { SelectedFacts } from '../../../../../../../structures/graph/types/selection';

/**
 * Let the value choose the field where the declarations that apply give rows or names of a kind the types take, and the address has a
 * field for them: rows for a list, names for every other value. The field of the declaration written first would leave the children of the
 * other one without a node.
 * @param graph - The template containing the fields.
 * @param twins - The fields of the address, one for each kind of node.
 * @param facts - The selection with the field that the declarations choose.
 * @returns The selection, with `byValue` where a value can choose another field.
 */
export function layOutByValue(
  graph: Graph,
  twins: readonly number[],
  facts: SelectedFacts,
): SelectedFacts {
  const { field, accept, selections } = facts;
  if (field < 0 || twins.length < 2) return Object.freeze(facts);
  const find = (kind: number) => twins.find((id) => graph.kind[id] === kind);
  const rows =
    (accept & K_ARRAY) !== 0 &&
    selections.some(({ children }) => children?.hasRows)
      ? find(ARRAY)
      : undefined;
  const names =
    (accept & K_OBJECT) !== 0 &&
    selections.some(({ children }) => children?.hasNames)
      ? find(OBJECT)
      : undefined;
  if ((rows ?? field) === field && (names ?? field) === field)
    return Object.freeze(facts);
  const byValue: { rows: SelectedFacts; names: SelectedFacts } = {
    rows: facts,
    names: facts,
  };
  const own = Object.freeze({ ...facts, byValue });
  const layOut = (to = field, kinds = facts.kinds): SelectedFacts =>
    to === field && kinds === facts.kinds
      ? own
      : Object.freeze({ ...own, field: to, kinds });
  byValue.rows = layOut(rows, listKinds(facts.kinds));
  byValue.names = layOut(names);
  Object.freeze(byValue);
  return own;
}

/** List the kinds of a field that shows a list, so that its array methods apply, also where the names are written first. */
const listKinds = (kinds: SelectedFacts['kinds']): SelectedFacts['kinds'] =>
  kinds.includes(SCHEMA_TYPE_ARRAY)
    ? kinds
    : Object.freeze(
        kinds.map((kind) =>
          kind === SCHEMA_TYPE_OBJECT ? SCHEMA_TYPE_ARRAY : kind,
        ),
      );
