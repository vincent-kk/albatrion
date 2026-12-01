import { hasOwnProperty } from '@winglet/common-utils/lib';

import { HINT_CONTROL_KEYS } from '@/schema-form/constants/reservedSchemaKeys';

import { ownedSchemaValues } from '../../../../utils/cache/valueMemos';
import type { EffectiveSchemaFields } from '../../types/state';
import { isObjectRecord } from '../finalize/isObjectRecord';

/**
 * Keep single-value hints while behavioral rules remain in source declarations.
 * @param target - Fresh effective schema whose controls hint may be replaced.
 * @param source - Authored controls object; other values contribute no hint.
 * @param clearsUndefined - Whether an explicitly undefined key clears the prior hint.
 * @returns Nothing; updates and registers only a newly allocated controls envelope.
 */
export function applyControlHints(
  target: EffectiveSchemaFields,
  source: unknown,
  clearsUndefined = false,
): void {
  if (!isObjectRecord(source)) return;
  const previous = target.controls;
  const controls = { ...previous };
  const hints = source;
  for (const key of HINT_CONTROL_KEYS)
    if (hints[key] !== undefined) controls[key] = hints[key];
    else if (clearsUndefined && hasOwnProperty(hints, key))
      delete controls[key];
  if (Object.keys(controls).length) {
    target.controls = controls;
    ownedSchemaValues.add(controls);
  } else if (previous !== undefined) delete target.controls;
}
