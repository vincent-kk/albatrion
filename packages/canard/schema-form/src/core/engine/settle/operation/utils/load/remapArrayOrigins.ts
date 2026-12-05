import { isArray } from '@winglet/common-utils/filter';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { OriginalLayout } from '../../../types/originalLayout';
import { readLoadOrigin } from '../../../utils/readings/readLoadOrigin';
import { replaceOriginalLayout } from './replaceOriginalLayout';

/**
 * Update positional correspondence without rewriting any original container.
 * @param data - Latest load input.
 * @param layout - Alignment before the edit.
 * @param path - Edited array's typed address.
 * @param previousPositions - Prior index for each position or -1 for a fresh one.
 * @param inserted - Original of any newly inserted position, absent on resize.
 * @returns Alignment version that keeps each survivor's original and nested alignment.
 */
export function remapArrayOrigins(
  data: ModelValue,
  layout: OriginalLayout | undefined,
  path: FieldPath,
  previousPositions: readonly number[],
  inserted?: ModelValue,
): OriginalLayout | undefined {
  const origin = readLoadOrigin(data, layout, path);
  const previous = origin.layout?.items ?? origin.value;
  const items = previousPositions.map((index) =>
    index < 0 ? inserted : isArray(previous) ? previous[index] : undefined,
  );
  const children = new Map<FieldPath[number], OriginalLayout>();
  for (const [name, child] of origin.layout?.children ?? [])
    if (typeof name === 'string') children.set(name, child);
  for (const [index, prior] of previousPositions.entries()) {
    const child = origin.layout?.children?.get(prior);
    if (child !== undefined) children.set(index, child);
  }
  return replaceOriginalLayout(layout, path, { children, items });
}
