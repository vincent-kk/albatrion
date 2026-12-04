import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { sourceSlot } from '../../../../utils/sources/sourceSlot';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { collectEquations } from '../collectEquations';
import { collectTrimmedArrays } from '../collectTrimmedArrays';
import { indexEquationReads } from '../equationDependencies/indexEquationReads';
import { readLoadProtectionToken } from './relations/readLoadProtectionToken';
import { hasSameLoadIncidences } from './relations/hasSameLoadIncidences';
import { EquationTable } from './relations/EquationTable';
import type { LayoutShape } from './relations/LayoutShape';
import type { LayoutRelation, LayoutRelationOwner } from './relations/layoutRelation';
import { orderLayoutComponents } from './relations/orderLayoutComponents';
import { readComponentOrder } from './relations/readComponentOrder';
import { patchLayoutComponents } from './relations/patchLayoutComponents';
import { patchLayoutRelation } from './relations/patchLayoutRelation';

/** A layout without equations needs no occurrence or adjacency installation. */
const EMPTY_RELATION: LayoutRelation = {
  frames: EMPTY_ARRAY,
  hasGates: false,
  hasLoadIncidences: false,
  occurrences: new EquationTable(EMPTY_ARRAY),
  equations: EMPTY_ARRAY,
  trimmed: EMPTY_ARRAY,
  edges: EMPTY_ARRAY,
  readers: EMPTY_ARRAY,
  readerIds: EMPTY_ARRAY,
  index: indexEquationReads(EMPTY_ARRAY, EMPTY_ARRAY, undefined),
  replacements: new Set(),
  componentOrder: EMPTY_ARRAY,
  components: EMPTY_ARRAY,
  reverseComponents: EMPTY_ARRAY,
};

/**
 * Reuse the previous relation when the canonical projector reports the same binding shape.
 * @param state - Canonical Solve inputs, including any active load scope
 * @param layout - Candidate tree supplying potential raw replacements
 * @param shape - Exact structural facts captured during that projection
 * @param owner - Previous relation and the destination for this layout's graph
 * @param usesFixedNamedGeometry - The installed relation still owns this blueprint and slot resolver
 * @returns Bound occurrences with their ordered predecessor rows and components
 */
export function resolveLayoutGraph(
  state: ProjectionState,
  layout: ProjectedField,
  shape: LayoutShape | undefined,
  owner: LayoutRelationOwner,
  usesFixedNamedGeometry = false,
): LayoutRelation {
  const { load } = state.input;
  const previous = owner.current;
  if (previous && (usesFixedNamedGeometry || shape?.isUnchanged) &&
    hasSameLoadIncidences(previous, previous.hasGates ? load : undefined))
    return previous;

  const equations = shape
    ? collectEquations({ ...state, layoutShape: shape }, layout)
    : EMPTY_ARRAY;
  const trimmed = collectTrimmedArrays(layout);
  if (equations.length === 0) {
    owner.current = undefined;
    return trimmed.length === 0 ? EMPTY_RELATION : { ...EMPTY_RELATION, trimmed };
  }
  const hasGates = equations.some(({ kind }) => kind === 'gate');
  const relationLoad = hasGates ? load : undefined;
  const adjacency = patchLayoutRelation(previous, equations, layout, trimmed, relationLoad);
  const occurrences = new EquationTable(equations);
  const componentOrder = patchLayoutComponents(previous, equations, adjacency.edges)
    .components.map((members) => members.length === 1 ? members[0] : members);
  const fixedBlueprint = !hasGates && state.input.blueprint.capabilities.isBranchless &&
    state.input.resolveSourceSlot === sourceSlot && shape?.hasFixedNamedGeometry
    ? state.input.blueprint
    : undefined;
  const relation = {
    frames: fixedBlueprint ? EMPTY_ARRAY : shape?.frames ?? EMPTY_ARRAY,
    fixedBlueprint,
    hasGates,
    hasLoadIncidences: relationLoad !== undefined,
    loadScope: relationLoad && readLoadProtectionToken(relationLoad),
    occurrences,
    get equations() { return occurrences.observe(); },
    trimmed,
    ...adjacency,
    componentOrder,
    get components() { return [...readComponentOrder(componentOrder)]; },
    get reverseComponents(): readonly (readonly number[])[] {
      return orderLayoutComponents(adjacency.edges, this.components, true);
    },
  };
  owner.current = relation;
  return relation;
}
