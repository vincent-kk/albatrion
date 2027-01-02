import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import {
  KIND_BITS,
  K_ARRAY,
  K_EVERY,
  K_NULL,
  K_OBJECT,
  K_SCALARS,
} from '../../../../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import type { Kind } from '../../../../../../../structures/contract/types/graphInput';
import type { AppliedContributions, SelectedFacts, SelectionPlan } from '../../../../../../../structures/graph/types/selection';
import { readSelectedType } from '../../../../../../../structures/state/utils/selections/readSelectedType';
import { findDecider } from './findDecider';
import { listDeclarations } from './listDeclarations';
import type { PlacedSelection } from './placeSelection';

/**
 * Let the value choose the field where the declarations that apply give rows or names of a kind the types take, and the address has a
 * field for them: rows for a list, names for an object and for no value. Where open alternatives state a container and a type without
 * children, a value of that type has the field without children. The field of the declaration written first would leave the children of the
 * other one without a node.
 * @param graph - The template containing the fields.
 * @param plan - The address: its fields, one for each kind of node, and its nodes, of which the one that the value chooses gives the field
 *   its type.
 * @param facts - The selection with the field that the declarations choose.
 * @param selected - The declarations that apply, each with the node that holds it.
 * @param placed - Those of them that choose a node (`placeSelection`), and the one that decides that field.
 * @returns The selection, with `byValue` where a value can choose another field.
 */
export function layOutByValue(
  graph: Graph,
  { twins, candidates }: Pick<SelectionPlan, 'twins' | 'candidates'>,
  facts: SelectedFacts,
  selected: AppliedContributions['contributions'],
  { deciders, decidingContribution: typed }: Pick<PlacedSelection, 'deciders' | 'decidingContribution'>,
): SelectedFacts {
  const { field, openKinds, selections } = facts;
  if (field < 0 || twins.length < 2) return Object.freeze(facts);
  const find = (kind: number) => twins.find((id) => graph.kind[id] === kind);
  // A stated container has its place whether or not its children are written.
  const isStated = openKinds !== K_EVERY;
  const rows =
    (openKinds & K_ARRAY) !== 0 &&
    (isStated || selections.some(({ children }) => children?.hasRows))
      ? find(ARRAY)
      : undefined;
  const names =
    (openKinds & K_OBJECT) !== 0 &&
    (isStated || selections.some(({ children }) => children?.hasNames))
      ? find(OBJECT)
      : undefined;
  // Without a stated type no value asks for a node without children.
  const scalars = openKinds === K_EVERY ? 0 : openKinds & K_SCALARS;
  const readScalars = (kinds: readonly Kind[]) =>
    kinds.filter((kind) => (KIND_BITS[kind] & scalars) !== 0);
  const findLeaf = (kinds: readonly Kind[]) =>
    kinds.length === 0
      ? undefined
      : twins.find((id) => graph.kind[id] === LEAF && graph.ntype[id] === readSelectedType(kinds));
  const leaf =
    graph.kind[field] === LEAF
      ? undefined
      : findLeaf(readScalars(facts.kinds));
  if ((rows ?? field) === field && (names ?? field) === field && leaf === undefined)
    return Object.freeze(facts);
  const byValue: { rows: SelectedFacts; names: SelectedFacts; rest: SelectedFacts } = {
    rows: facts,
    names: facts,
    rest: facts,
  };
  const own = Object.freeze({
    ...facts,
    byValue,
    ...(rows !== undefined && { canTakeRows: true as const }),
  });
  const layOut = (to: number | undefined, kind: Container): SelectedFacts => {
    if (to === undefined) return own;
    const edge = facts.edge.shape.kinds.includes(kind)
      ? facts.edge
      : (candidates.find(({ shape }) => shape.kinds.includes(kind)) ?? facts.edge);
    return Object.freeze({
      ...own,
      field: to,
      placeTypes: CONTAINER_PLACES[kind],
      edge,
      // What a field shows is kept by this list, and the two layouts show different schemas.
      selections: listDeclarations(selected, edge),
      // The declaration that gives the node its row is one that gives this container.
      typedEdge: edge,
      typedContribution: findDecider(deciders, typed, [kind], edge) ?? null,
      kinds: listKinds(facts.kinds, kind, isStated ? edge.shape.kinds : undefined),
    });
  };
  const forRows = layOut(rows, SCHEMA_TYPE_ARRAY);
  const forNames = layOut(names, SCHEMA_TYPE_OBJECT);
  // A container that the types leave out is no value, which the other one stands for.
  byValue.rows = rows === undefined && isStated ? forNames : forRows;
  byValue.names = names === undefined && isStated ? forRows : forNames;
  const { shape } = facts.edge;
  const kinds = shape.staticKinds ?? shape.kinds;
  const hasRows = kinds.includes(SCHEMA_TYPE_ARRAY);
  byValue.rest =
    hasRows === kinds.includes(SCHEMA_TYPE_OBJECT)
      ? own
      : hasRows ? byValue.rows : byValue.names;
  if (leaf !== undefined) {
    const takes = (kind: Kind) => (KIND_BITS[kind] & scalars) !== 0;
    const edge = candidates.find(({ shape }) => shape.kinds.some(takes)) ?? facts.edge;
    byValue.rest = Object.freeze({
      ...byValue.names,
      field: leaf,
      placeTypes: facts.kinds.filter(takes),
      edge,
      selections: listDeclarations(selected, edge),
      typedEdge: edge,
      typedContribution: findDecider(deciders, typed, facts.kinds.filter(takes), edge) ?? null,
      kinds: cutKinds(facts.kinds, edge.shape.kinds),
    });
  }
  Object.freeze(byValue);
  return own;
}

/** The kinds of the places with children (`SchemaSite.placeTypes`), one list for every field. */
const CONTAINER_PLACES: Readonly<Record<Container, readonly Kind[]>> = Object.freeze({
  array: Object.freeze<Kind[]>([SCHEMA_TYPE_ARRAY]),
  object: Object.freeze<Kind[]>([SCHEMA_TYPE_OBJECT]),
});

/** The kind of a value with children. */
type Container = typeof SCHEMA_TYPE_ARRAY | typeof SCHEMA_TYPE_OBJECT;

/**
 * List the kinds of a field that shows a container: those of its node and null where the types are stated, else its own in the place of
 * the other container, whichever the declarations write first.
 */
const listKinds = (
  kinds: SelectedFacts['kinds'],
  own: Container,
  nodeKinds: readonly Kind[] | undefined,
): SelectedFacts['kinds'] => {
  if (nodeKinds) return cutKinds(kinds, nodeKinds);
  const other = own === SCHEMA_TYPE_ARRAY ? SCHEMA_TYPE_OBJECT : SCHEMA_TYPE_ARRAY;
  if (!kinds.includes(other)) return kinds;
  return Object.freeze(
    kinds.includes(own)
      ? kinds.filter((kind) => kind !== other)
      : kinds.map((kind) => (kind === other ? own : kind)),
  );
};

/** Leave the kinds that a node can be, and null. */
const cutKinds = (
  kinds: SelectedFacts['kinds'],
  nodeKinds: readonly Kind[],
): SelectedFacts['kinds'] => {
  const mask = nodeKinds.reduce((bits, kind) => bits | KIND_BITS[kind], K_NULL);
  return Object.freeze(kinds.filter((kind) => (KIND_BITS[kind] & mask) !== 0));
};
