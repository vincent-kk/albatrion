import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import { FLAG } from '../../../../structures/graph/constants/occurrenceKinds';
import { THREW } from '../../constants/threw';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the decision a flag or gate takes from its evaluation (MODEL 228): its result as a boolean; after a throw a gate
 * turns off what it gates, and a flag contributes nothing, so its field's flag keeps the value it has with no expression
 * (`visible` true, `readOnly` and `disabled` false; settle.controls-context.test.ts:53 on the product).
 * @param state - The mounted state; read only.
 * @param occurrence - A flag or gate occurrence.
 * @param raw - The result of `evaluate`, or THREW.
 * @returns The decision to publish.
 */
export function readDecision(state: State, occurrence: number, raw: unknown): boolean {
  if (raw !== THREW) return raw === true;
  const template = state.template[occurrence];
  const localIndex = state.local[occurrence];
  if (template.flagNames?.has(localIndex)) return template.flagNames.get(localIndex) === CONTROL_KEY.visible;
  return state.kind[occurrence] === FLAG && template.flagOf[template.owner[localIndex]] === localIndex;
}
