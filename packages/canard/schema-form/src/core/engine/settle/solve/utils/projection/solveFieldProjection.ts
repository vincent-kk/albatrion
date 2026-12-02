import {
  mergeEffectiveSchema,
  selectFacetDeclarations,
} from '../../../../blueprint';
import { isTypelessDeclaration } from '../../../../utils/nodeIdentity/isTypelessDeclaration';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import type { FieldAdmission } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { readSolvedTypeSchema } from '../selection/readSolvedTypeSchema';
import type { prepareFieldProjection } from './prepareFieldProjection';
import { readSelectedStrategy } from './readSelectedStrategy';
import { mergeBoundDeclarations } from './utils/mergeBoundDeclarations';
import { readAuthoredFallbackRow } from './utils/readAuthoredFallbackRow';

/** Selection and source binding contributed by one blueprint edge. */
type FieldProjection = ReturnType<typeof prepareFieldProjection>;

/**
 * Solve the selections that reach one address before projecting any of its descendants.
 * @param state - Effective schema policy and memo local to the solve
 * @param projections - At least one bound edge, in authored layout order
 * @returns Merged field reading and all the routes that can contribute child layout
 */
export function solveFieldProjection(
  state: ProjectionState,
  projections: readonly FieldProjection[],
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
    !isTypelessDeclaration(declaration, hasConjunctionShape);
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
  const isLive = live.length > 0;
  const template = firstTyped
    ? (chosen.template.declarationRows?.get(firstTyped.id) ?? chosen.template)
    : isLive
      ? readAuthoredFallbackRow(chosen.template, templates)
      : chosen.template;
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
  let admission: FieldAdmission = { isLive: false };
  if (isLive) {
    let rows = state.strategyMemo?.get(merged);
    if (!rows && state.strategyMemo) {
      rows = new WeakMap();
      state.strategyMemo.set(merged, rows);
    }
    const strategy =
      rows?.get(template) ?? readSelectedStrategy(template, schemaFacets);
    rows?.set(template, strategy);
    admission = { isLive: true, strategy };
  }
  return {
    ...chosen,
    template,
    declarations,
    selected,
    facets,
    effective: readSolvedTypeSchema(merged, types, selected),
    ...admission,
    types,
    hasTypeConflict,
    layouts: projections,
  };
}
