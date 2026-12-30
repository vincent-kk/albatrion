import type { BlueprintSchema } from '../../../engine';
import { requireRuntimeFieldNode } from '../../runtime/requireRuntimeFieldNode';
import type { FieldNode } from '../../type';

/**
 * Binding-only; not exported from src/index.ts.
 * Read the settings a field has itself, for code that needs nothing of its children. A change of a child leaves them the same
 * object, and nothing is put together to read them.
 * @param node - Public occurrence supplied by the mounted schema-form binding.
 * @returns What `jsonSchema` shows without the schemas of the children; an object has no `properties` in it.
 * @throws TypeError when the node does not belong to the binding runtime.
 */
export const readFieldNodeOwnSchema = (node: FieldNode): BlueprintSchema =>
  requireRuntimeFieldNode(node).__schema__.schema;
