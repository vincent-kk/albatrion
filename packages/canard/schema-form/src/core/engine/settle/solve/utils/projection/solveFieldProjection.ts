import { mergeEffectiveSchema } from '../../../../blueprint';
import { foldAllowedTypes } from '../../../../utils/nodeIdentity/foldAllowedTypes';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { readStructuralTypes } from '../selection/readStructuralTypes';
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
  const effective = mergeEffectiveSchema(
    anchor.template,
    selected.map(({ id }) => id),
    { mode: 'runtime', isAtomic: state.input.blueprint.isAtomic },
    state.schemaMemo,
    projections.length > 1
      ? selected.filter(({ controlHost }) => controlHost === undefined)
      : undefined,
  );
  const types = readSelectedTypes(anchor.template, effective, selected);
  const { hasTypeConflict } = effective;
  const kind =
    live.length > 0 && !hasTypeConflict ? foldAllowedTypes(types) : undefined;
  const held =
    fold && projections.find(({ bound }) => bound.slot === fold.initialSlot);
  const matches =
    fold && kind !== undefined
      ? projections.filter(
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
  const chosen = fold
    ? (matching ?? held ?? first)
    : hasTypeConflict
      ? first
      : anchor;
  return {
    ...chosen,
    bound: stored?.bound ?? chosen.bound,
    declarations,
    selected,
    effective,
    isLive: live.length > 0,
    types:
      hasTypeConflict && projections.length > 1
        ? readStructuralTypes(chosen.template)
        : types,
    hasTypeConflict,
    hasCombinedTypes: live.length > 1,
    bindsFold:
      fold === undefined ||
      matching !== undefined ||
      fold.current !== undefined,
    layouts: projections,
  };
}
