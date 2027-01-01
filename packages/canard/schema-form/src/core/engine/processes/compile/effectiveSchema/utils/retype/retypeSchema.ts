import { isArray } from '@winglet/common-utils/filter';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type {
  BlueprintNode,
  EffectiveSchema,
  SelectedSchema,
} from '../../../../../structures/blueprint';
import type { SchemaTypeName } from '../../../../../foundations/types/schemaType';
import { sameList } from '../../../../../foundations/utils/compute/sameList';
import { spellType } from '../spelling/spellType';
import { isStated } from './retypeSchema/isStated';

/** Retyped envelopes by merged envelope and solved kinds, so equal sites share one object. */
const retyped = new WeakMap<EffectiveSchema, Map<string, EffectiveSchema>>();

/**
 * State the solved kinds in a merged schema's `type` and `nullable`. When a selected facet lists `null` inside an
 * array `type` and the field takes it, the kinds stay inline in `type`; otherwise `type` holds the non-null kinds as `spellType`
 * writes them and `nullable: true` marks a `null` an author wrote. A merge whose keywords already
 * say this is kept; one without a written `null`, or built from the static kinds, also needs no stray `nullable`.
 * @param selected - The merge of the field's schema facets
 * @param kinds - The kinds the field takes. While its types have nothing in common they are without null, which the merge alone
 *   cannot tell.
 * @param nodeType - The type of the node that the field has. The merge can have another one, because it starts from the first
 *   declaration that applies, and it cannot tell whether a piece is open outside its branch as well.
 * @returns The merged envelope or a retyped copy
 */
export function retypeSchema(
  selected: SelectedSchema,
  kinds: readonly SchemaTypeName[],
  nodeType: BlueprintNode['schemaType'],
): EffectiveSchema {
  const { merged, hasInlineNull, typed } = selected;
  const { schema } = merged;
  if (typeof schema === 'boolean' || schema.type === NODE_TYPE_VIRTUAL) return merged;
  const nonNull = kinds.filter((kind) => kind !== SCHEMA_TYPE_NULL);
  const nullable = selected.hasAuthoredNull && kinds.includes(SCHEMA_TYPE_NULL);
  const inline = nullable && hasInlineNull;
  const spelled = spellType(nonNull, nodeType);
  const sameType =
    spelled === schema.type ||
    (isArray(spelled) && isArray(schema.type) && sameList(schema.type, spelled));
  if (isStated(schema, kinds, nullable, inline, sameType, selected.hasAuthoredNull && typed !== undefined))
    return merged;
  const key =
    (inline ? 'inline:' : 'split:') +
    [...kinds, String(isArray(spelled)), String(spelled)].join(KEY_JOIN_SEPARATOR);
  let variants = retyped.get(merged);
  if (!variants) retyped.set(merged, (variants = new Map()));
  const held = variants.get(key);
  if (held) return held;
  const { nullable: _nullable, ...facets } = schema;
  const type = inline ? Object.freeze([...kinds]) : sameType ? schema.type : isArray(spelled) ? Object.freeze(spelled) : spelled;
  const envelope: EffectiveSchema = Object.freeze({
    ...merged,
    schema: Object.freeze({ ...facets, type, ...(!inline && nullable && { nullable: true }) }),
  });
  variants.set(key, envelope);
  return envelope;
}
