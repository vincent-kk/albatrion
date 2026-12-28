import { DECLARATION_SCOPE_NODE } from '@/schema-form/core/engine/foundations/constants/declaration';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaFields } from '../../types/state';
import { isObjectRecord } from '../finalize/isObjectRecord';
import { readControlHintKeys } from '../readControlHintKeys';

/**
 * Keep single-value hints while behavioral rules remain in source declarations.
 * @param target - Fresh effective schema whose controls hint may be replaced.
 * @param source - Authored controls object.
 * @param scope - Only node declarations may publish a watch list.
 * @returns Nothing; updates and registers only a newly allocated controls envelope.
 */
export function applyControlHints(
  target: EffectiveSchemaFields,
  source: unknown,
  scope: PropertyDeclaration['scope'] = DECLARATION_SCOPE_NODE,
): void {
  if (!isObjectRecord(source)) return;
  const controls = { ...target.controls };
  for (const key of readControlHintKeys(scope))
    if (source[key] !== undefined) controls[key] = source[key];
  if (Object.keys(controls).length) {
    target.controls = controls;
    ownedSchemaValues.add(controls);
  }
}
