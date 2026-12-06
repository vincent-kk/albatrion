import { expect } from 'vitest';

import type { Reading, State } from '../../../__tests__/step-reference/types';
import type { SettlementState } from '../../types/settlementState';
import type { FieldReading } from '../../types/solvedState';
import type { captureCommittedReferenceBindings } from './captureCommittedReferenceBindings';
import { readEngineSettlementMemory } from './readEngineSettlementMemory';

/**
 * Compare complete mark and formula-key readings at the successful field lifetime.
 * @param state - Engine's committed memory and binding index.
 * @param field - Engine field of the successful commit.
 * @param reference - Reference memory for the independently captured binding.
 * @param reading - Reference field of the corresponding successful commit.
 * @param mark - Reference default mark at that committed lifetime.
 * @param bindings - Independent reference indices captured at that commit.
 */
export function compareSettlementMemory(
  state: SettlementState,
  field: FieldReading,
  reference: State['memory'],
  reading: Reading,
  mark: boolean,
  bindings: ReturnType<typeof captureCommittedReferenceBindings>,
): void {
  const path = field.context.dataPath;
  const virtual = state.blueprint.nodes[field.template]?.kind === 'virtual';
  const actual = readEngineSettlementMemory(state, field, virtual);
  const slot = bindings.slots.get(reading.instance);
  const key = slot === undefined ? undefined : reference.keys.get(slot);
  const declaration = key && bindings.declarations.get(key.declaration);
  if (key && declaration === undefined)
    throw new Error('Missing authored formula declaration at ' + path);
  expect(actual.mark, path + ' default mark').toBe(mark);
  expect(actual.key, path + ' derived key').toStrictEqual(
    key && { declaration, inputs: key.inputs },
  );
  // Kept as exposed: no search showed the settings unreachable from a node, and the authored declaration is
  // handed back unchanged (rule B1 class 2).
  expect(field.settings?.derived, path + ' published derived settings').toBe(
    declaration,
  );
}
