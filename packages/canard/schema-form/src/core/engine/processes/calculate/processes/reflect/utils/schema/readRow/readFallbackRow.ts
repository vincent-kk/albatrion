import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';

import {
  NODE_TYPE_UNION,
  NODE_TYPE_VIRTUAL,
} from '@/schema-form/constants/fieldNodeTypes';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintNode } from '../../../../../../../structures/blueprint';
import type { SchemaTypeName } from '../../../../../../../foundations/types/schemaType';
import { foldAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { readNodeType } from '../../../../../../../foundations/utils/nodeIdentity/readNodeType';

/** The kinds whose nodes have children. */
const CONTAINERS = [SCHEMA_TYPE_OBJECT, SCHEMA_TYPE_ARRAY] as const;

/**
 * Retype the anchor's row to the solved kinds when they differ from the row's: the row kind is the single
 * non-null kind (`integer` reads as `number`), `union` for several, `null` for none; a union with no container
 * routes of its own is a terminal that needs the sole layout. An object or a list keeps its row where the kinds have neither: a
 * piece of a branch took them away while it applies, which narrows the value and never the node.
 * @param anchor - The anchor edge's template
 * @param kinds - The solved kinds
 * @returns The anchor when its kinds fold to the same set, else a frozen row inheriting the anchor
 */
export function readFallbackRow(anchor: BlueprintNode, kinds: readonly SchemaTypeName[]): BlueprintNode {
  if (anchor.kind === NODE_TYPE_VIRTUAL) return anchor;
  const { kind, schemaType, isNullable } = readNodeType(kinds);
  if (CONTAINERS.some((container) => container === anchor.kind && !kinds.includes(container))) return anchor;
  if (foldAllowedTypes(schemaType) === foldAllowedTypes(anchor.schemaType) && isNullable === anchor.isNullable) return anchor;
  return Object.freeze(Object.create(anchor, {
    kind: { value: kind },
    schemaType: { value: schemaType },
    strategyCapability: { value: kind !== NODE_TYPE_UNION || anchor.hasUnionLayoutChildren ? anchor.strategyCapability : { kind: NODE_STRATEGY_TERMINAL, requiresSoleLayout: true } },
    isNullable: { value: isNullable },
  }));
}
