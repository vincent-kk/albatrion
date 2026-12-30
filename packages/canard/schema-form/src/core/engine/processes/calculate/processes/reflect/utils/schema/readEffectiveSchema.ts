import { mergeSelectedSchema, retypeSchema } from '../../../../../compile';
import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';

/**
 * State the effective schema of a live field: when the selection is the anchor edge's own contribution list and that
 * edge carries its merged schema (no contribution has a gate), that one; otherwise the merge of the site's selection.
 * Single-valued settings follow the order the site gives them. Then the solved kinds in its `type`. The type conflict is the site's, not decided again.
 * @param site - The field's schema facts
 * @returns The effective schema, with the site's conflict facts
 */
export function readEffectiveSchema(site: SchemaSite): EffectiveSchema {
  const { node, blueprint, schema } = site.edge.authored;
  const constant = site.selections === site.edge.contributions ? schema : undefined;
  const selected = constant ?? mergeSelectedSchema(node, blueprint.isAtomic, readOwnDeclarations(site.selections), false, site.settings && readOwnDeclarations(site.settings), site.hasSeveralShapes, site.written && readOwnDeclarations(site.written));
  const conflict = site.conflict?.authored.declaration.id;
  const effective = retypeSchema(selected, site.kinds, site.hasTypeConflict);
  if (effective.hasTypeConflict === site.hasTypeConflict && effective.typeConflictDeclaration === conflict) return effective;
  return Object.freeze({
    schema: effective.schema,
    hasTypeConflict: site.hasTypeConflict,
    ...(conflict !== undefined && { typeConflictDeclaration: conflict }),
  });
}
