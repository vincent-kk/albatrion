import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { collectEquations } from '../collectEquations';
import { collectTrimmedArrays } from '../collectTrimmedArrays';
import { indexEquationReads } from '../equationDependencies/indexEquationReads';
import { readLoadProtectionToken } from './relations/readLoadProtectionToken';
import { hasSameLoadIncidences } from './relations/hasSameLoadIncidences';
import { EquationTable } from './relations/EquationTable';
import type { LayoutRelation, LayoutRelationOwner } from './relations/layoutRelation';
import { orderLayoutComponents } from './relations/orderLayoutComponents';
import { readComponentOrder } from './relations/readComponentOrder';
import { patchLayoutComponents } from './relations/patchLayoutComponents';
import { patchLayoutRelation } from './relations/patchLayoutRelation';

/** A layout without equations needs no occurrence or adjacency installation. */
const EMPTY_RELATION: LayoutRelation = {
  hasGates: false,
  hasLoadIncidences: false,
  occurrences: new EquationTable(EMPTY_ARRAY),
  equations: EMPTY_ARRAY,
  trimmed: EMPTY_ARRAY,
  edges: EMPTY_ARRAY,
  readers: EMPTY_ARRAY,
  readerIds: EMPTY_ARRAY,
  readerRows: EMPTY_ARRAY,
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
 * @param owner - Previous relation and the destination for this layout's graph
 * @param candidateChanged - Whether the candidate closed a different graph shape
 * @returns Bound occurrences with their ordered predecessor rows and components
 */
export function resolveLayoutGraph(
  state: ProjectionState,
  layout: ProjectedField,
  owner: LayoutRelationOwner,
  candidateChanged?: boolean,
): LayoutRelation {
  const { load } = state.input;
  const previous = owner.current;
  const unchanged = candidateChanged === false ? previous : undefined;
  if (unchanged && hasSameLoadIncidences(unchanged, unchanged.hasGates ? load : undefined))
    return unchanged;

  const { isBranchless, hasDerive } = state.input.blueprint.capabilities;
  const equations = unchanged?.equations ?? (hasDerive || !isBranchless
    ? collectEquations(state, layout)
    : EMPTY_ARRAY);
  const trimmed = unchanged?.trimmed ?? collectTrimmedArrays(layout);
  if (equations.length === 0 && !previous?.readerIds.length) {
    owner.current = trimmed.length === 0 ? EMPTY_RELATION : { ...EMPTY_RELATION, trimmed };
    return owner.current;
  }
  const hasGates = equations.some(({ kind }) => kind === 'gate');
  const relationLoad = hasGates ? load : undefined;
  const adjacency = patchLayoutRelation(previous, equations, layout, trimmed, relationLoad,
    state.checkpoint?.hasOccurrences ? state.checkpoint : undefined, owner.journal);
  const occurrences = new EquationTable(equations, adjacency.readerIds);
  const componentOrder = patchLayoutComponents(previous, equations, adjacency.edges)
    .components.map((members) => members.length === 1 ? members[0] : members);
  const relation = {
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
