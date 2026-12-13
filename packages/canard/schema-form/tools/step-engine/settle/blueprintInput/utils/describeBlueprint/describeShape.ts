import type { BlueprintNode, StoredSourceAddress } from '../../../../blueprint';
import type {
  Kind,
  ShapeInput,
  StoredLayoutInput,
} from '../../../types/engineContract/formInput';

/** Every kind; a virtual group's address accepts any. */
const ALL_KINDS: readonly Kind[] = Object.freeze(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null']);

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
  const kinds = node.kind === 'virtual' ? ALL_KINDS
    : node.authoredTypes ?? (node.isNullable && !row.includes('null') ? [...row, 'null' as const] : row);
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
