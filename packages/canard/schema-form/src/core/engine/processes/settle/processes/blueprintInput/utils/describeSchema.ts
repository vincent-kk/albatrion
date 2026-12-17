import type { EffectiveSchema } from '../../../../../structures/blueprint';
import type { SchemaSite } from '../../../structures/contract/types/formEngine';
import { EDGE_NOT_DESCRIBED_MESSAGE } from '../constants/errorMessages';
import { retypeSchema } from './describeSchema/retypeSchema';
import { contributionSources } from './sources/contributionSources';
import { edgeSources } from './sources/edgeSources';
import { mergeSchemaFacets } from './mergeSchemaFacets';

/**
 * State the effective schema of a live field: when the selection is the anchor edge's own contribution list and that
 * edge carries its merged facets from `describeBlueprint` (no contribution has a gate), those; otherwise the merge of
 * the site's selection. Then the solved kinds in its `type`. The type conflict is the site's, not decided again.
 * @param site - The field's schema facts
 * @returns The effective schema, with the site's conflict facts
 * @throws Error when the site's objects were not described by `describeBlueprint`
 */
export function describeSchema(site: SchemaSite): EffectiveSchema {
  const source = edgeSources.get(site.edge);
  if (!source) throw new Error(EDGE_NOT_DESCRIBED_MESSAGE);
  const constant = site.selections === site.edge.contributions ? source.facets : undefined;
  const { merged, hasInlineNull, usesStaticKinds } = constant ?? mergeSchemaFacets(source.node, source.blueprint.isAtomic, site.selections, false);
  const conflict = site.conflict && contributionSources.get(site.conflict)?.declaration.id;
  const effective = retypeSchema(merged, site.kinds, hasInlineNull, usesStaticKinds);
  if (effective.hasTypeConflict === site.hasTypeConflict && effective.typeConflictDeclaration === conflict) return effective;
  return Object.freeze({
    schema: effective.schema,
    hasTypeConflict: site.hasTypeConflict,
    ...(conflict !== undefined && { typeConflictDeclaration: conflict }),
  });
}
