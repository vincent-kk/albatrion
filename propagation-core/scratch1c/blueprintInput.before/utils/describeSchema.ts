import { mergeEffectiveSchema } from '../../../blueprint';
import type { EffectiveSchema } from '../../../blueprint';
import type { SchemaSite } from '../../types/engineContract/formEngine';
import { retypeSchema } from './describeSchema/retypeSchema';
import { contributionSources } from './sources/contributionSources';
import { edgeSources } from './sources/edgeSources';
import { selectSchemaFacets } from './selectSchemaFacets';

/**
 * Merge the renderer hints of a live field from its schema facets on the anchor's template, then state the solved
 * kinds in its `type`. The type conflict is the site's, not decided again.
 * @param site - The field's schema facts
 * @returns The effective schema, with the site's conflict facts
 * @throws Error when the site's objects were not described by `describeBlueprint`
 */
export function describeSchema(site: SchemaSite): EffectiveSchema {
  const source = edgeSources.get(site.edge);
  if (!source) throw new Error('An edge was not described by describeBlueprint');
  const facets = selectSchemaFacets(site.selections);
  const declarations = facets.map((facet) => {
    const declaration = contributionSources.get(facet)?.declaration;
    if (!declaration) throw new Error('A contribution was not described by describeBlueprint');
    return declaration;
  });
  const merged = mergeEffectiveSchema(source.node, [], { mode: 'runtime', isAtomic: source.blueprint.isAtomic }, undefined, declarations);
  const hasInlineNull = declarations.some(({ schema }) => typeof schema === 'object' && Array.isArray(schema.type) && schema.type.includes('null'));
  const usesStaticKinds = !facets.some(({ kinds }) => kinds !== undefined);
  const conflict = site.conflict && contributionSources.get(site.conflict)?.declaration.id;
  const effective = retypeSchema(merged, site.kinds, hasInlineNull, usesStaticKinds);
  if (effective.hasTypeConflict === site.hasTypeConflict && effective.typeConflictDeclaration === conflict) return effective;
  return Object.freeze({
    schema: effective.schema,
    hasTypeConflict: site.hasTypeConflict,
    ...(conflict !== undefined && { typeConflictDeclaration: conflict }),
  });
}
