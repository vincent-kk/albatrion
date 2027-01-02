import { isPlainObject } from '@winglet/common-utils/filter';

import { keepMemo } from '../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../foundations/utils/cache/readMemo';
import { sameValue } from '../../../../../foundations/utils/compute/sameValue';
import type { EffectiveSchema } from '../../../../../structures/blueprint';
import type { MergedResults } from '../../types/options';
import { outlineSchema } from './outlineSchema';
import { findPresentation } from './findPresentation';
import { keepPresentation } from './keepPresentation';

/**
 * Give the kept equal result for a new one, and keep the new one where there is none.
 * @param results - The kept results of the node; gains the new one.
 * @param merged - The new result.
 * @param isSelected - Whether declarations were selected for it. The merge of all declarations is an object of its own.
 */
export function shareResult(
  { byOutline, presentations }: MergedResults,
  merged: EffectiveSchema,
  isSelected: boolean,
): EffectiveSchema {
  const outline = outlineSchema(merged);
  const alike = readMemo(byOutline, outline) ?? [];
  const equal = isSelected
    ? alike.find((existing) => sameValue(existing, merged))
    : undefined;
  if (equal) return equal;
  keepMemo(byOutline, outline, [...alike, merged].slice(-byOutline.limit));
  const group = isPlainObject(merged.schema) && merged.schema.presentation;
  if (isPlainObject<Record<string, unknown>>(group)) {
    const entries = new Map(Object.entries(group));
    if (!findPresentation(presentations, entries))
      keepPresentation(presentations, entries, group);
  }
  return merged;
}
