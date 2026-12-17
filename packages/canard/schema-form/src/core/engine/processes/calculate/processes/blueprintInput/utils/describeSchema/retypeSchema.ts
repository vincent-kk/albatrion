import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type { SchemaTypeName } from '../../../../../../foundations/types/schemaType';
import { readNodeType } from '../../../../../../foundations/utils/nodeIdentity/readNodeType';
import { isSameType } from './retypeSchema/isSameType';
import { isStated } from './retypeSchema/isStated';

/** Retyped envelopes by merged envelope and solved kinds, so equal sites share one object. */
const retyped = new WeakMap<EffectiveSchema, Map<string, EffectiveSchema>>();

/**
 * State the solved kinds in a merged schema's `type` and `nullable`. When a selected facet lists `null` inside an
 * array `type` and there is no conflict, the kinds stay inline in `type`; otherwise `type` holds the non-null kinds
 * (one kind as a name, none as `null`) and `nullable: true` marks a nullable field. A merge whose keywords already
 * say this is kept; one built from the static kinds also needs no stray `nullable`.
 * @param merged - The merged envelope of the field's schema facets
 * @param kinds - The solved kinds
 * @param hasInlineNull - Whether a selected facet authors `null` inside an array `type`
 * @param usesStaticKinds - Whether no selected facet states kinds
 * @returns The merged envelope or a retyped copy
 */
export function retypeSchema(
  merged: EffectiveSchema,
  kinds: readonly SchemaTypeName[],
  hasInlineNull: boolean,
  usesStaticKinds: boolean,
): EffectiveSchema {
  const { schema } = merged;
  if (typeof schema === 'boolean' || schema.type === NODE_TYPE_VIRTUAL) return merged;
  const nonNull = kinds.filter((kind) => kind !== SCHEMA_TYPE_NULL);
  const nullable = kinds.includes(SCHEMA_TYPE_NULL);
  const inline = nullable && !merged.hasTypeConflict && hasInlineNull;
  const sameType = isSameType(schema.type, nonNull);
  if (isStated(schema, kinds, nullable, inline, sameType, usesStaticKinds)) return merged;
  const key = (inline ? 'inline:' : 'split:') + kinds.join(KEY_JOIN_SEPARATOR);
  let variants = retyped.get(merged);
  if (!variants) retyped.set(merged, (variants = new Map()));
  const held = variants.get(key);
  if (held) return held;
  const { nullable: _nullable, ...facets } = schema;
  const type = inline ? Object.freeze([...kinds]) : sameType ? schema.type : readNodeType(nonNull).schemaType;
  const envelope: EffectiveSchema = Object.freeze({
    ...merged,
    schema: Object.freeze({ ...facets, type, ...(!inline && nullable && type !== SCHEMA_TYPE_NULL && { nullable: true }) }),
  });
  variants.set(key, envelope);
  return envelope;
}
