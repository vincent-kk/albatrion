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

import type {
  BlueprintNode,
  StoredSourceAddress,
} from '../../../../../../structures/blueprint';
import type {
  Kind,
  ShapeInput,
  StoredLayoutInput,
} from '../../../../structures/contract/types/graphInput';

/** Every kind; a virtual group's address accepts any. */
const ALL_KINDS: readonly Kind[] = Object.freeze([SCHEMA_TYPE_OBJECT, SCHEMA_TYPE_ARRAY, SCHEMA_TYPE_STRING, SCHEMA_TYPE_NUMBER, SCHEMA_TYPE_INTEGER, SCHEMA_TYPE_BOOLEAN, SCHEMA_TYPE_NULL]);

/** One shape per template; templates belong to one blueprint, so the cache needs no blueprint key. */
const shapes = new WeakMap<BlueprintNode, ShapeInput>();

/**
 * Describe the storage facts of a template. Its kinds are the authored kinds, else the row's kinds with `null` when
 * the row is nullable; a virtual group accepts every kind.
 * @param node - A template
 * @returns The shared frozen shape
 */
export function describeShape(node: BlueprintNode): ShapeInput {
  const held = shapes.get(node);
  if (held) return held;
  const row = node.schemaType === undefined ? [] : typeof node.schemaType === 'string' ? [node.schemaType] : node.schemaType;
  const kinds = node.kind === NODE_TYPE_VIRTUAL ? ALL_KINDS
    : node.authoredTypes ?? (node.isNullable && !row.includes(SCHEMA_TYPE_NULL) ? [...row, SCHEMA_TYPE_NULL] : row);
  const readLayout = node.readOpaqueSourceLayout;
  const shape: ShapeInput = Object.freeze({
    schemaPath: node.schemaPath,
    kinds: Object.freeze([...kinds]),
    separateUnionRoutes: node.hasUnionLayoutChildren === true,
    ...(readLayout && { storedLayout: () => describeStoredLayout(readLayout()) }),
  });
  shapes.set(node, shape);
  return shape;
}

/**
 * Wrap a stored source address as a stored layout.
 * @param address - The blueprint's typed address
 * @returns The layout, descending lazily
 */
function describeStoredLayout(address: StoredSourceAddress): StoredLayoutInput {
  return {
    derived: address.isDerived,
    descend: (step) => {
      const child = address.child(step);
      return child && describeStoredLayout(child);
    },
  };
}
