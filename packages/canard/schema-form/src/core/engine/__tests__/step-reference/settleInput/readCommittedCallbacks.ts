import type { Projection } from '../project';
import { readCallbackSchema } from '../readCallbackSchema';
import type { CallbackSchema, Field, FormContext, State } from '../types';

/**
 * Retain only callback metadata of the live fields at a successful commit.
 * @param fields - Layout of the chosen solution.
 * @param projection - Selected declarations at that boundary.
 * @param context - Form context used to obtain the solution.
 * @returns Selected schemas by address and the context of that commit.
 */
export function readCommittedCallbacks(
  fields: readonly Field[],
  projection: Projection,
  context: FormContext,
): NonNullable<State['committedCallbacks']> {
  const schemas = new Map<string, CallbackSchema>();
  for (const field of fields)
    if (projection.bySlot.get(field.slot.id)?.isLive)
      schemas.set(field.path, readCallbackSchema(field, projection));
  return { schemas, context };
}
