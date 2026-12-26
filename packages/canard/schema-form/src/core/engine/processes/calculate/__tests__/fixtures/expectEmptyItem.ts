import { expect } from 'vitest';

import type { FieldNode } from '@/schema-form/core/surface';

/**
 * Assert that an array item is vacant.
 * @param item - Live item node at a non-nullable leaf position
 * @param source - What the caller stored there: `null` where it supplied one, undefined where it supplied nothing
 * @returns Nothing; fails unless the source is as stated, the value is undefined and the item is no misfit
 */
export const expectEmptyItem = (
  item: FieldNode,
  source: null | undefined,
): void => {
  expect([item.source, item.value, item.isMisfit]).toEqual([
    source,
    undefined,
    false,
  ]);
};
