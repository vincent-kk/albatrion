import { mergeSelectedSchema, retypeSchema } from '../../../../../compile';
import type { BlueprintNode, EffectiveSchema } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { takesFields } from '../../../../structures/contract/utils/kinds/takesFields';
import { omitProperties } from './omitProperties';
import { readAcceptedKinds } from '../../../../structures/contract/utils/rows/readAcceptedKinds';
import { readRow } from '../../../../structures/contract/utils/rows/readRow';

/**
 * State the settings that the declarations of a field give it: when the selection is the anchor edge's own contribution list and that
 * edge carries its merged schema (no contribution has a gate), that one; otherwise the merge of the site's selection.
 * Single-valued settings follow the order the site gives them. Then the kinds the field takes (`readAcceptedKinds`) in its `type` and `nullable`. The type conflict is the site's, not decided again.
 * @param site - The field's schema facts
 * @param row - The row of the field, where a record is bound to it already (`readRow`).
 * @returns The schema, with the site's conflict facts and the rows of a list as its last declaration writes them
 */
export function readOwnSchema(
  site: SchemaSite,
  { schemaType }: Pick<BlueprintNode, 'schemaType'> = readRow(site),
): EffectiveSchema {
  const { node, blueprint, schema } = site.edge.authored;
  const constant = site.selections === site.edge.contributions ? schema : undefined;
  const selected = constant ?? mergeSelectedSchema(node, blueprint, readOwnDeclarations(site.selections), false, site.settings && readOwnDeclarations(site.settings), site.hasSeveralShapes, site.written && readOwnDeclarations(site.written), site.typedContribution && site.typedContribution.authored.declaration);
  const conflict = site.conflict?.authored.declaration.id;
  const named = { kinds: site.namedKinds ?? site.kinds, hasTypeConflict: site.hasTypeConflict };
  const retyped = retypeSchema(selected, readAcceptedKinds(named), schemaType);
  const effective = takesFields(site) ? retyped : omitProperties(retyped);
  if (effective.hasTypeConflict === site.hasTypeConflict && effective.typeConflictDeclaration === conflict) return effective;
  return Object.freeze({
    schema: effective.schema,
    hasTypeConflict: site.hasTypeConflict,
    ...(conflict !== undefined && { typeConflictDeclaration: conflict }),
  });
}
