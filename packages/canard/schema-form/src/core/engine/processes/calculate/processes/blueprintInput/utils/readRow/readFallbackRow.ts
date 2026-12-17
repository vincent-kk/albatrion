import {
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';

import {
  NODE_TYPE_UNION,
  NODE_TYPE_VIRTUAL,
} from '@/schema-form/constants/fieldNodeTypes';

import {
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_NUMBER,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintNode } from '../../../../../../structures/blueprint';
import type { SchemaTypeName } from '../../../../../../foundations/types/schemaType';
import { KIND_BITS } from '../../../../structures/contract/utils/kinds/kindBits';
import { readNonNullType } from '../kinds/readNonNullType';

/**
 * Retype the anchor's row to the solved kinds when they differ from the row's: the row kind is the single
 * non-null kind (`integer` reads as `number`), `union` for several, `null` for none; a union with no container
 * routes of its own is a terminal that needs the sole layout.
 * @param anchor - The anchor edge's template
 * @param kinds - The solved kinds
 * @returns The anchor when its kinds fold to the same set, else a frozen row inheriting the anchor
 */
export function readFallbackRow(anchor: BlueprintNode, kinds: readonly SchemaTypeName[]): BlueprintNode {
  if (anchor.kind === NODE_TYPE_VIRTUAL) return anchor;
  const nonNull = kinds.filter((kind) => kind !== SCHEMA_TYPE_NULL);
  const scalar = nonNull[0] ?? SCHEMA_TYPE_NULL;
  const kind = nonNull.length > 1 ? NODE_TYPE_UNION : scalar === SCHEMA_TYPE_INTEGER ? SCHEMA_TYPE_NUMBER : scalar;
  const schemaType = readNonNullType(nonNull);
  const isNullable = kinds.includes(SCHEMA_TYPE_NULL);
  if (foldKinds(schemaType) === foldKinds(anchor.schemaType) && isNullable === anchor.isNullable) return anchor;
  return Object.freeze(Object.create(anchor, {
    kind: { value: kind },
    schemaType: { value: schemaType },
    strategyCapability: { value: kind !== NODE_TYPE_UNION || anchor.hasUnionLayoutChildren ? anchor.strategyCapability : { kind: NODE_STRATEGY_TERMINAL, requiresSoleLayout: true } },
    isNullable: { value: isNullable },
  }));
}

/**
 * Fold a row's kinds to a bit set, ignoring `null` unless it is the only kind.
 * @param kinds - A row kind, a list of kinds, or none
 * @returns The bit set
 */
function foldKinds(kinds: SchemaTypeName | readonly SchemaTypeName[] | undefined): number {
  if (kinds === undefined) return KIND_BITS.null;
  if (typeof kinds === 'string') return KIND_BITS[kinds];
  const mask = kinds.reduce((bits, kind) => (kind === SCHEMA_TYPE_NULL ? bits : bits | KIND_BITS[kind]), 0);
  return mask || KIND_BITS.null;
}
