import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaFields } from '../../types/state';
import { isObjectRecord } from '../finalize/isObjectRecord';
import { readControlHintKeys } from '../readControlHintKeys';

/**
 * Keep single-value hints while behavioral rules remain in source declarations.
 * @param target - Fresh effective schema whose controls hint may be replaced.
 * @param source - Authored controls object.
 * @param declaration - Source of the controls, absent for a plain node.
 * @returns Nothing; updates and registers only a newly allocated controls envelope.
 */
export function applyControlHints(
  target: EffectiveSchemaFields,
  source: unknown,
  declaration?: PropertyDeclaration,
): void {
  if (!isObjectRecord(source)) return;
  const controls = { ...target.controls };
  for (const key of readControlHintKeys(declaration))
    if (source[key] !== undefined) controls[key] = source[key];
  if (Object.keys(controls).length) {
    target.controls = controls;
    ownedSchemaValues.add(controls);
  }
}
