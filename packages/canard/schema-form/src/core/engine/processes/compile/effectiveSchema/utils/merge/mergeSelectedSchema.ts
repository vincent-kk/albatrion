import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';
import {
  EFFECTIVE_SCHEMA_MODE_RUNTIME,
} from '@/schema-form/core/constants/effectiveSchemaMode';

import { findTypedDeclaration, selectFacetDeclarations, writesNull } from '../../../../../structures/blueprint';
import type {
  Blueprint,
  BlueprintNode,
  PropertyDeclaration,
  SelectedSchema,
} from '../../../../../structures/blueprint';
import { mergeEffectiveSchema } from './mergeEffectiveSchema';

/**
 * Merge the schema facets among a field's selected declarations on its template, which holds each result. The whole
 * ungated list of a template is the set merged when its node is created, so it is asked for without a selection and
 * answers with the template's static merge where one exists; any other selection is passed as selected declarations.
 * @param node - The field's template.
 * @param blueprint - The blueprint of the template, with its renderer atomic-value predicate and the inputs of its forms.
 * @param selected - The field's own selected declarations in total order, without controls other fields address to it.
 * @param isConstant - Whether every contribution applies without a runtime gate.
 * @param settings - The same declarations in the order in which their settings replace each other, where the place of the
 *   field tells it.
 * @param hasSeveralShapes - Whether several open ways bring one of the shapes, so that it is not the only one.
 * @param written - The same declarations as they are written, each at its last open way.
 * @param decided - The one that decides the node, or null for none, where the open ways tell it.
 * @returns The merge with the facts `retypeSchema` and the behavior row read.
 */
export function mergeSelectedSchema(
  node: BlueprintNode,
  { isAtomic, inputs }: Pick<Blueprint, 'isAtomic' | 'inputs'>,
  selected: readonly PropertyDeclaration[],
  isConstant: boolean,
  settings?: readonly PropertyDeclaration[],
  hasSeveralShapes?: boolean,
  written?: readonly PropertyDeclaration[],
  decided?: PropertyDeclaration | null,
): SelectedSchema {
  const facets = selectFacetDeclarations(selected, hasSeveralShapes);
  const typed =
    decided === undefined ? findTypedDeclaration(facets) : decided && facets.includes(decided) ? decided : undefined;
  // Even a gate compiled away as true is still a gate to the static merge.
  const shouldUseStaticMerge = isConstant && selected.every(({ gates }) => gates.length === 0);
  return {
    merged: mergeEffectiveSchema(
      node,
      [],
      { mode: EFFECTIVE_SCHEMA_MODE_RUNTIME, isAtomic, inputs },
      undefined,
      shouldUseStaticMerge ? undefined : facets,
      settings?.filter((declaration) => facets.includes(declaration)),
      written?.filter((declaration) => facets.includes(declaration)),
    ),
    hasInlineNull: facets.some(({ schema }) => typeof schema === 'object' && isArray(schema.type) && schema.type.includes(SCHEMA_TYPE_NULL)),
    // With no selected kind the row comes from the whole address, including ungated alternatives.
    hasAuthoredNull: (typed ? facets : node.declarations).some(({ schema }) => writesNull(schema)),
    ...(typed && { typed }),
  };
}
