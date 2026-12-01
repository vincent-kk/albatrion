import {
  mergeEffectiveSchema,
  selectFacetDeclarations,
} from '../../../../blueprint';
import { foldAllowedTypes } from '../../../../utils/nodeIdentity/foldAllowedTypes';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { readSolvedTypeSchema } from '../selection/readSolvedTypeSchema';
import type { prepareFieldProjection } from './prepareFieldProjection';
import { mergeBoundDeclarations } from './utils/mergeBoundDeclarations';

/** Selection and source binding contributed by one blueprint edge. */
type FieldProjection = ReturnType<typeof prepareFieldProjection>;

/**
 * Solve the selections that reach one address before projecting any of its descendants.
 * @param state - Effective schema policy and memo local to the solve
 * @param projections - At least one bound edge, in authored layout order
 * @param fold - Source held by an installed or provisional array position
 * @returns Merged field reading and all the routes that can contribute child layout
 */
export function solveFieldProjection(
  state: ProjectionState,
  projections: readonly FieldProjection[],
  fold?: FoldProjection,
) {
  const first = projections[0];
  const live = projections.filter(({ isLive }) => isLive);
  const anchor = live[0] ?? first;
  const declarations =
    projections.length === 1
      ? first.declarations
      : mergeBoundDeclarations(
          projections.map((projection) => projection.declarations),
        );
  const selected =
    projections.length === 1
      ? first.selected
      : mergeBoundDeclarations(
          projections
            .filter(({ isAdmitted }) => isAdmitted)
            .map((projection) => projection.selected),
        );
  const templates = projections.map(({ template }) => template);
  const facets = selectFacetDeclarations(selected);
  const merged = mergeEffectiveSchema(
    anchor.template,
    [],
    { mode: 'runtime', isAtomic: state.input.blueprint.isAtomic },
    state.schemaMemo,
    facets.filter(({ controlHost }) => controlHost === undefined),
  );
  const types = readSelectedTypes(templates, declarations, merged, selected);
  const { hasTypeConflict } = merged;
  const kind = live.length > 0 ? foldAllowedTypes(types) : undefined;
  const held =
    fold && projections.find(({ bound }) => bound.slot === fold.initialSlot);
  const matches =
    kind !== undefined && (fold || live.length > 1)
      ? (fold ? projections : live).filter(
          ({ template }) => foldAllowedTypes(template.schemaType) === kind,
        )
      : [];
  const matching =
    matches.find(({ bound }) => bound === held?.bound) ??
    matches.find(({ bound }) => state.input.sources.has(bound.slot)) ??
    matches[0];
  const stored =
    !fold && typeof first.name === 'number'
      ? (projections.find(({ bound }) => state.input.sources.has(bound.slot)) ??
        first)
      : undefined;
  const chosen = matching ?? held ?? anchor;
  return {
    ...chosen,
    bound: stored?.bound ?? chosen.bound,
    declarations,
    selected,
    facets,
    effective: readSolvedTypeSchema(merged, types, selected),
    isLive: live.length > 0,
    types,
    hasTypeConflict,
    bindsFold:
      fold === undefined ||
      matching !== undefined ||
      fold.current !== undefined,
    layouts: projections,
  };
}
