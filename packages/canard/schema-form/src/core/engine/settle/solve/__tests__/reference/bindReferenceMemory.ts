import { isFunction, isPlainObject } from '@winglet/common-utils/filter';

import { declarations } from '../../../../__tests__/step-reference/declarations';
import type { Field, State } from '../../../../__tests__/step-reference/types';
import type { FieldMemory, MemoryByInstance } from '../../../types/fieldMemory';
import type { ModelData } from '../../../types/modelData';
import { isModelValue } from '../../../utils/operation/isModelValue';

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
        inputs: key.inputs.map(readInput),
      },
    });
  }
  return output;
};

/**
 * Narrow a captured source or context read in the reference's wider value domain.
 * @param value - Formula key input from an authored plain fixture
 * @returns Model data with callable context leaves preserved
 */
function readInput(value: unknown): ModelData {
  if (
    isModelValue(value) ||
    isPlainObject<Readonly<Record<string, ModelData>>>(value)
  )
    return value;
  if (isFunction<(...parameters: ModelData[]) => unknown>(value)) return value;
  throw new Error('Unsupported formula key input in the reference comparison');
}
