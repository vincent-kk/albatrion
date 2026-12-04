import { isArray } from '@winglet/common-utils/filter';

import {
  mergeEffectiveSchema,
  selectFacetDeclarations,
} from '../../../../blueprint';
import type { FieldAdmission } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { readSelectedOptions } from '../selection/readSelectedOptions';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { readSolvedTypeSchema } from '../selection/readSolvedTypeSchema';
import { readStaticAddressTypes } from '../selection/readStaticAddressTypes';
import type { prepareFieldProjection } from './prepareFieldProjection';
import { readSelectedStrategy } from './readSelectedStrategy';
import { mergeBoundDeclarations } from './utils/mergeBoundDeclarations';
import { readAuthoredFallbackRow } from './utils/readAuthoredFallbackRow';
import { readReferenceHolderPath } from './utils/readReferenceHolderPath';

/** Selection and source binding contributed by one blueprint edge. */
type FieldProjection = ReturnType<typeof prepareFieldProjection>;

/**
 * Solve the selections that reach one address before projecting any of its descendants.
 * @param state - Blueprint schema policy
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
  const schemaFacets = facets.filter(
    ({ controlHost }) => controlHost === undefined,
  );
  const firstTyped = schemaFacets.find(
    ({ ownTypes }) => ownTypes !== undefined,
  );
  const fallback =
    firstTyped === undefined ? readStaticAddressTypes(templates) : undefined;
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
    : isLive && fallback
      ? readAuthoredFallbackRow(chosen.template, fallback)
      : chosen.template;
  const merged = mergeEffectiveSchema(
    anchor.template,
    [],
    { mode: 'runtime', isAtomic: state.input.blueprint.isAtomic },
    undefined,
    schemaFacets,
  );
  const { hasTypeConflict } = merged;
  const types = readSelectedTypes(
    templates,
    merged,
    hasTypeConflict ? firstTyped?.ownTypes : fallback,
  );
  const admission: FieldAdmission = isLive
    ? { isLive: true, strategy: readSelectedStrategy(template, schemaFacets) }
    : { isLive: false };
  const effective = readSolvedTypeSchema(
    anchor.template, merged, types, schemaFacets, fallback !== undefined,
  );
  const requiredNames =
    typeof effective.schema === 'object' && isArray(effective.schema.required)
      ? effective.schema.required : undefined;
  const choices = readSelectedOptions(facets);
  const derivedChoice = template.kind === 'virtual' ? undefined : readSelectedControl(facets, 'derived');
  const defaultRule = template.kind === 'virtual' ? undefined : readSelectedDefault(facets);
  const defaultTarget = defaultRule && declarations.find(({ role }) => role === 'declaration');
  const shapeKeys = projections.flatMap(({ entry, template }) => {
    const holder = readReferenceHolderPath(state.input.blueprint.schema, template, entry);
    return holder === undefined ? [] : [holder];
  });
  return {
    ...chosen,
    template,
    declarations,
    selected,
    facets,
    effective,
    requiredNames,
    choices,
    derivedChoice,
    defaultRule,
    defaultTarget,
    templates,
    shapeKeys,
    ...admission,
    types,
    hasTypeConflict,
    layouts: projections,
  };
}
