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
import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type { AppliedContributions, SelectedFacts, SelectionPlan } from '../../../../../../../structures/graph/types/selection';
import { findDecider } from './findDecider';

/**
 * Let the value choose the field where the declarations that apply give rows or names of a kind the types take, and the address has a
 * field for them: rows for a list, names for an object and for no value. The field of the declaration written first would leave the children of the
 * other one without a node.
 * @param graph - The template containing the fields.
 * @param plan - The address: its fields, one for each kind of node, and its nodes, of which the one that the value chooses gives the field
 *   its type.
 * @param facts - The selection with the field that the declarations choose.
 * @param selected - The declarations that apply, each with the node that holds it.
 * @param typed - The declaration that decides that field.
 * @returns The selection, with `byValue` where a value can choose another field.
 */
export function layOutByValue(
  graph: Graph,
  { twins, candidates }: Pick<SelectionPlan, 'twins' | 'candidates'>,
  facts: SelectedFacts,
  selected: AppliedContributions['contributions'],
  typed: ContributionInput | undefined,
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
  const byValue: { rows: SelectedFacts; names: SelectedFacts; rest: SelectedFacts } = {
    rows: facts,
    names: facts,
    rest: facts,
  };
  const own = Object.freeze({
    ...facts,
    byValue,
    ...(rows !== undefined && { takesRows: true as const }),
  });
  const layOut = (to: number | undefined, kind: Container): SelectedFacts => {
    if (to === undefined) return own;
    const edge = facts.edge.shape.kinds.includes(kind)
      ? facts.edge
      : (candidates.find(({ shape }) => shape.kinds.includes(kind)) ?? facts.edge);
    return Object.freeze({
      ...own,
      field: to,
      edge,
      // What a field shows is kept by this list, and the two layouts show different schemas.
      selections: Object.freeze([...selections]),
      // The declaration that gives the node its row is one that gives this container.
      typedEdge: edge,
      typed: findDecider(selected, typed, [kind], edge) ?? null,
      kinds: listKinds(facts.kinds, kind),
    });
  };
  byValue.rows = layOut(rows, SCHEMA_TYPE_ARRAY);
  byValue.names = layOut(names, SCHEMA_TYPE_OBJECT);
  const { kinds } = facts.edge.shape;
  const leadsRows = kinds.includes(SCHEMA_TYPE_ARRAY);
  byValue.rest =
    leadsRows === kinds.includes(SCHEMA_TYPE_OBJECT)
      ? own
      : leadsRows ? byValue.rows : byValue.names;
  Object.freeze(byValue);
  return own;
}

type Container = typeof SCHEMA_TYPE_ARRAY | typeof SCHEMA_TYPE_OBJECT;

/** List the kinds of a field that shows a container: its own and null, whichever the declarations write first. */
const listKinds = (kinds: SelectedFacts['kinds'], own: Container): SelectedFacts['kinds'] => {
  const other = own === SCHEMA_TYPE_ARRAY ? SCHEMA_TYPE_OBJECT : SCHEMA_TYPE_ARRAY;
  if (!kinds.includes(other)) return kinds;
  return Object.freeze(
    kinds.includes(own)
      ? kinds.filter((kind) => kind !== other)
      : kinds.map((kind) => (kind === other ? own : kind)),
  );
};
