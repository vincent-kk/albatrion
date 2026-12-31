import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintNode } from '../../../../../../../structures/blueprint';
import type { SchemaTypeName } from '../../../../../../../foundations/types/schemaType';
import { foldAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { isNullOnlyType } from '../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import { readNodeType } from '../../../../../../../foundations/utils/nodeIdentity/readNodeType';
import { retypeRow } from './retypeRow';

/** The kinds whose nodes have children. */
const CONTAINERS = [SCHEMA_TYPE_OBJECT, SCHEMA_TYPE_ARRAY] as const;

/**
 * Retype the anchor's row to the solved kinds when they differ from the row's: the row kind is the single
 * non-null kind (`integer` reads as `number`), `union` for several. An object or a list keeps its row where
 * the kinds have neither: a piece of a branch took them away while it applies, which narrows the value and never the node. Null alone has no
 * input, so every row stays then.
 * Whether the row allows null is not decided here (`readRow`).
 * @param anchor - The anchor edge's template
 * @param kinds - The solved kinds
 * @returns The anchor when its kinds fold to the same set, else a row inheriting the anchor
 */
export function readFallbackRow(anchor: BlueprintNode, kinds: readonly SchemaTypeName[]): BlueprintNode {
  if (isNullOnlyType(kinds)) return anchor;
  if (CONTAINERS.some((container) => container === anchor.kind && !kinds.includes(container))) return anchor;
  const { kind, schemaType } = readNodeType(kinds);
  if (foldAllowedTypes(schemaType) === foldAllowedTypes(anchor.schemaType)) return anchor;
  return retypeRow(anchor, { kind, schemaType, isNullable: anchor.isNullable });
}
