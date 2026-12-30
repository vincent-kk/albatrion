import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { mergeSelectedSchema, retypeSchema } from '../../../../../compile';
import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';
import { omitProperties } from './omitProperties';
import { readAcceptedKinds } from './readAcceptedKinds';

/**
 * State the settings that the declarations of a field give it: when the selection is the anchor edge's own contribution list and that
 * edge carries its merged schema (no contribution has a gate), that one; otherwise the merge of the site's selection.
 * Single-valued settings follow the order the site gives them. Then the kinds the field takes (`readAcceptedKinds`) in its `type` and `nullable`. The type conflict is the site's, not decided again.
 * @param site - The field's schema facts
 * @returns The schema, with the site's conflict facts and the rows of a list as its last declaration writes them
 */
export function readOwnSchema(site: SchemaSite): EffectiveSchema {
  const { node, blueprint, schema } = site.edge.authored;
  const constant = site.selections === site.edge.contributions ? schema : undefined;
  const selected = constant ?? mergeSelectedSchema(node, blueprint, readOwnDeclarations(site.selections), false, site.settings && readOwnDeclarations(site.settings), site.hasSeveralShapes, site.written && readOwnDeclarations(site.written), site.typed && site.typed.authored.declaration);
  const conflict = site.conflict?.authored.declaration.id;
  const retyped = retypeSchema(
    selected,
    readAcceptedKinds(site),
    site.hasTypeConflict ? node.schemaType : undefined,
  );
  // Fields belong to an object: another kind that writes `properties` beside its type never has one.
  const hasNoFields =
    typeof retyped.schema === 'object' &&
    retyped.schema[SCHEMA_KEYWORD_PROPERTIES] !== undefined &&
    site.kinds.length > 0 &&
    !site.kinds.includes(SCHEMA_TYPE_OBJECT);
  const effective = hasNoFields ? omitProperties(retyped) : retyped;
  if (effective.hasTypeConflict === site.hasTypeConflict && effective.typeConflictDeclaration === conflict) return effective;
  return Object.freeze({
    schema: effective.schema,
    hasTypeConflict: site.hasTypeConflict,
    ...(conflict !== undefined && { typeConflictDeclaration: conflict }),
  });
}
