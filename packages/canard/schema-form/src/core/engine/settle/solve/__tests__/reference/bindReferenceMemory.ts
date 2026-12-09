import { declarations } from '../../../../__tests__/step-reference/declarations';
import type { Field, State } from '../../../../__tests__/step-reference/types';
import type { FieldMemory, MemoryByInstance } from '../../../types/fieldMemory';

/**
 * Rebind reference comparison keys to their authored schema positions.
 * @param state - Incoming reference memory, held fixed through the next Solve
 * @param fields - Concrete layout used to resolve reference rule orders
 * @returns Read-only formula memory by lifetime for the engine
 */
export const bindReferenceMemory = (
  state: State,
  fields: Field[],
): MemoryByInstance => {
  const rules = declarations(fields);
  const output = new Map<number, FieldMemory>();
  for (const field of fields) {
    const key = state.memory.keys.get(field.slot.id);
    const rule =
      key &&
      rules.find(
        ({ kind, order, field: owner }) =>
          kind === 'derived' &&
          order === key.declaration &&
          owner.slot.id === field.slot.id,
      );
    if (
      !rule ||
      rule.kind !== 'derived' ||
      !key ||
      !rule.derived.expression.schemaPath
    )
      continue;
    output.set(field.slot.instance, {
      isEdited: false,
      isTouched: false,
      resetInteractionDecisions: [],
      derivedKey: {
        declaration: rule.derived.expression.schemaPath,
        inputs: [...key.inputs],
      },
    });
  }
  return output;
};
