import {
  WRITE_MODE_MERGE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { State } from '../../../../../structures/state/types/state';
import { copyDeclaredInput } from './copyInput/copyDeclaredInput';

/**
 * Copy an input on entry at field `id` (MODEL 63, 65, 278): like `copyOnEntry`, and at a declared layout its
 * own keys are recognized even when non-enumerable (unknown keys only when enumerable); each key is read once.
 * Explicit undefined keys in branch objects survive until the equality decision (MODEL 276); installation
 * clears their sources and omits them from the object (MODEL 63, 280).
 * @param state - The mounted state; read only (the template decides which keys are declared).
 * @param id - The occurrence the value is addressed to; its layout and alternatives guide recognition of nested keys.
 * @param value - A value as the caller supplied it; never mutated.
 * @param path - The containers being copied above `v`, used to detect a cycle; pass a fresh `[]` at the top.
 * @param mode - Merge preserves named clears, including nested plain data patches on the gated path.
 * @returns The copy, or `CYCLIC` when `v` contains a container that is its own ancestor.
 */
export function copyInput(
  state: State,
  id: number,
  value: unknown,
  path: object[],
  mode: 'write' | 'merge' = 'write',
): unknown {
  if (value === null || typeof value !== 'object') return value;
  return copyDeclaredInput(state.template[id], state.local[id], value, path, mode === WRITE_MODE_MERGE);
}
