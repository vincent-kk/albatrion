import { SCHEMA_KEYWORD_DEFAULT } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaFields } from '../../types/state';
import { isObjectRecord } from '../finalize/isObjectRecord';

/**
 * Drop the `controls.default` hint where a later declaration fills the field with its standard `default`. An input reads
 * `controls.default` first, so it would be told another default than the one the field took.
 * @param target - Merged hints; its controls are replaced by an owned copy when the hint goes.
 * @param ordered - The merged declarations in the order of single-valued settings, the winner last.
 */
export function dropOutrankedDefault(
  target: EffectiveSchemaFields,
  ordered: readonly PropertyDeclaration[],
): void {
  if (target.controls?.default === undefined) return;
  for (let index = ordered.length - 1; index >= 0; index--) {
    const { schema } = ordered[index];
    if (typeof schema !== 'object') continue;
    if (isObjectRecord(schema.controls) && schema.controls.default !== undefined) return;
    if (schema[SCHEMA_KEYWORD_DEFAULT] === undefined) continue;
    const { default: _outranked, ...controls } = target.controls;
    if (Object.keys(controls).length) {
      target.controls = controls;
      ownedSchemaValues.add(controls);
    } else delete target.controls;
    return;
  }
}
