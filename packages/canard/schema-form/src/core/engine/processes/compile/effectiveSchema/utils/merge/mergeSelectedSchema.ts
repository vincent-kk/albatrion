import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';
import {
  EFFECTIVE_SCHEMA_MODE_RUNTIME,
} from '@/schema-form/core/constants/effectiveSchemaMode';

import { selectFacetDeclarations } from '../../../../../structures/blueprint';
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
 * @param isAtomic - The blueprint's renderer atomic-value predicate.
 * @param selected - The field's own selected declarations in total order, without controls other fields address to it.
 * @param isConstant - Whether every contribution applies without a runtime gate.
 * @returns The merge with the facts `retypeSchema` and the behavior row read.
 */
export function mergeSelectedSchema(
  node: BlueprintNode,
  isAtomic: Blueprint['isAtomic'],
  selected: readonly PropertyDeclaration[],
  isConstant: boolean,
): SelectedSchema {
  const facets = selectFacetDeclarations(selected);
  const typed = facets.find(({ ownTypes }) => ownTypes !== undefined);
  // Even a gate compiled away as true is still a gate to the static merge.
  const useStatic = isConstant && selected.every(({ gates }) => gates.length === 0);
  return {
    merged: mergeEffectiveSchema(node, [], { mode: EFFECTIVE_SCHEMA_MODE_RUNTIME, isAtomic }, undefined, useStatic ? undefined : facets),
    hasInlineNull: facets.some(({ schema }) => typeof schema === 'object' && isArray(schema.type) && schema.type.includes(SCHEMA_TYPE_NULL)),
    // With no selected kind the row comes from the whole address, including ungated alternatives.
    inferredOnly: !(typed ? facets : node.declarations).some(({ schema }) => typeof schema === 'object' && schema.type !== undefined),
    ...(typed && { typed }),
  };
}
