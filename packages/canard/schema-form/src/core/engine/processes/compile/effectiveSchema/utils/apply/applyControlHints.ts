import { HINT_CONTROL_KEYS } from '@/schema-form/constants/reservedSchemaKeys';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { EffectiveSchemaFields } from '../../types/state';
import { isObjectRecord } from '../finalize/isObjectRecord';

/**
 * Keep single-value hints while behavioral rules remain in source declarations.
 * @param target - Fresh effective schema whose controls hint may be replaced.
 * @param source - Authored controls object.
 * @returns Nothing; updates and registers only a newly allocated controls envelope.
 */
export function applyControlHints(
  target: EffectiveSchemaFields,
  source: unknown,
): void {
  if (!isObjectRecord(source)) return;
  const controls = { ...target.controls };
  for (const key of HINT_CONTROL_KEYS)
    if (source[key] !== undefined) controls[key] = source[key];
  if (Object.keys(controls).length) {
    target.controls = controls;
    ownedSchemaValues.add(controls);
  }
}
