import type { FieldNode } from '@/schema-form/core/surface';

/**
 * Read the diagnostic or committed schema through the public node surface.
 * @param node - Live node at the observation boundary.
 * @returns Its currently exposed schema.
 */
export function readPublicStrategySchema(node: FieldNode) {
  return node.jsonSchema;
}
