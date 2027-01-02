import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_NUMBER,
  SCHEMA_TYPE_OBJECT,
  SCHEMA_TYPE_STRING,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintNode } from '../../../../../../structures/blueprint';
import type {
  Kind,
  ShapeInput,
} from '../../../../structures/contract/types/graphInput';

/** Every kind; a virtual group's address accepts any. */
const ALL_KINDS: readonly Kind[] = Object.freeze([SCHEMA_TYPE_OBJECT, SCHEMA_TYPE_ARRAY, SCHEMA_TYPE_STRING, SCHEMA_TYPE_NUMBER, SCHEMA_TYPE_INTEGER, SCHEMA_TYPE_BOOLEAN, SCHEMA_TYPE_NULL]);

/** One shape per template; templates belong to one blueprint, so the cache needs no blueprint key. */
const shapes = new WeakMap<BlueprintNode, ShapeInput>();

/**
 * Build the storage facts of a template. Its kinds are the authored kinds, else the row's kinds with `null` when
 * the row is nullable; a virtual group accepts every kind.
 * @param node - A template
 * @returns The shared frozen shape
 */
export function buildShape(node: BlueprintNode): ShapeInput {
  const held = shapes.get(node);
  if (held) return held;
  const row = node.schemaType === undefined ? [] : typeof node.schemaType === 'string' ? [node.schemaType] : node.schemaType;
  const kinds = node.kind === NODE_TYPE_VIRTUAL ? ALL_KINDS
    : node.authoredTypes ?? (node.isNullable && !row.includes(SCHEMA_TYPE_NULL) ? [...row, SCHEMA_TYPE_NULL] : row);
  const shape: ShapeInput = Object.freeze({
    schemaPath: node.schemaPath,
    kinds: Object.freeze([...kinds]),
    strategy: node.strategyCapability,
    staticKinds: node.staticTypes,
    givers: node.kindGivers,
  });
  shapes.set(node, shape);
  return shape;
}
