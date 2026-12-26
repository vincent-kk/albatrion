import type { Schema } from '../../../types';

/**
 * Select a declaration at the named container binding.
 * @param active - Condition bound to the parent object.
 * @param schema - Declaration supplied to the property p.
 * @returns One authored overlay eligible under the condition.
 */
export function strategyPropertyOverlay(
  active: string,
  schema: Schema,
): Schema {
  return { controls: { active }, properties: { p: schema } };
}
