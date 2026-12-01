import {
  mergeEffectiveSchema,
  selectFacetDeclarations,
} from '../../../../blueprint';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import type { FoldProjection } from '../../types/foldProjection';
import type { ProjectionState } from '../../types/projectionState';
import { isTypeless } from '../selection/isTypeless';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { readSolvedTypeSchema } from '../selection/readSolvedTypeSchema';
import type { prepareFieldProjection } from './prepareFieldProjection';
import { bindProjectionSource } from './utils/bindProjectionSource';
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
  const hasConjunctionShape = declarations.some(
    ({ role, scope, context }) =>
      role === 'declaration' && scope === 'node' && context === 'conjunction',
  );
  const givesType = (declaration: BoundDeclaration) =>
    declaration.controlHost === undefined &&
    declaration.ownTypes !== undefined &&
    !isTypeless(declaration, hasConjunctionShape);
  const schemaFacets = facets
    .filter(({ controlHost }) => controlHost === undefined)
    .map((declaration) =>
      declaration.ownTypes !== undefined && !givesType(declaration)
        ? { ...declaration, ownTypes: undefined }
        : declaration,
    );
  const firstTyped = schemaFacets.find(
    ({ ownTypes }) => ownTypes !== undefined,
  );
  const chosen =
    (firstTyped &&
      live.find(({ selected }) =>
        selected.some(
          ({ id, schemaPath }) =>
            id === firstTyped.id && schemaPath === firstTyped.schemaPath,
        ),
      )) ??
    anchor;
  const template =
    (firstTyped && chosen.template.declarationRows?.get(firstTyped.id)) ??
    chosen.template;
  const merged = mergeEffectiveSchema(
    anchor.template,
    [],
    { mode: 'runtime', isAtomic: state.input.blueprint.isAtomic },
    state.schemaMemo,
    schemaFacets,
  );
  const types = readSelectedTypes(
    templates,
    declarations,
    merged,
    selected.some(givesType),
  );
  const { hasTypeConflict } = merged;
  const isLive = live.length > 0;
  return {
    ...chosen,
    ...bindProjectionSource(state, projections, chosen, types, isLive, fold),
    template,
    declarations,
    selected,
    facets,
    effective: readSolvedTypeSchema(merged, types, selected),
    isLive,
    types,
    hasTypeConflict,
    layouts: projections,
  };
}
