import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import {
  EFFECTIVE_SCHEMA_MODE_RUNTIME,
} from '@/schema-form/core/constants/effectiveSchemaMode';

import { mergeEffectiveSchema } from '../../../../compile';
import type { Blueprint, BlueprintNode } from '../../../../../structures/blueprint';
import type { ContributionInput } from '../../../structures/contract/types/formInput';
import { CONTRIBUTION_NOT_DESCRIBED_MESSAGE } from '../constants/errorMessages';
import type { MergedFacets } from './sources/edgeSources';
import { contributionSources } from './sources/contributionSources';
import { selectSchemaFacets } from './selectSchemaFacets';

/**
 * Merge the schema facets of a selection on the anchor's template through the product's merge, which holds each result
 * on the template. A constant selection (no contribution of the edge carries a gate) is the template's ungated
 * declarations, the set the product merges when it creates a node (fieldNodeFactory.ts:132), so it is asked for without
 * a selection and the product answers with the template's static merge where one exists; any other selection is passed
 * as selected declarations.
 * @param node - The anchor edge's template
 * @param isAtomic - The blueprint's renderer atomic-value predicate
 * @param selections - Selected contributions in total order
 * @param isConstant - Whether the selection is every contribution of an edge without gates
 * @returns The merged envelope with the facts its retyping and its behavior row read
 * @throws Error when a contribution was not described by `describeBlueprint`
 */
export function mergeSchemaFacets(
  node: BlueprintNode,
  isAtomic: Blueprint['isAtomic'],
  selections: readonly ContributionInput[],
  isConstant: boolean,
): MergedFacets {
  const facets = selectSchemaFacets(selections);
  const declarations = facets.map((facet) => {
    const declaration = contributionSources.get(facet)?.declaration;
    if (!declaration) throw new Error(CONTRIBUTION_NOT_DESCRIBED_MESSAGE);
    return declaration;
  });
  const typed = facets.find(({ kinds }) => kinds !== undefined);
  return {
    merged: mergeEffectiveSchema(node, [], { mode: EFFECTIVE_SCHEMA_MODE_RUNTIME, isAtomic }, undefined, isConstant ? undefined : declarations),
    hasInlineNull: declarations.some(({ schema }) => typeof schema === 'object' && Array.isArray(schema.type) && schema.type.includes(SCHEMA_TYPE_NULL)),
    usesStaticKinds: typed === undefined,
    ...(typed && { typed }),
  };
}
