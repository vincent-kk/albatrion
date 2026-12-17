import { hasOwnProperty } from '@winglet/common-utils/lib';

/**
 * Snapshot the caller's recognized keys before any of their values are read (MODEL 63, 278).
 * @param source - The plain object being copied.
 * @param declared - The declaration's recognized keys.
 * @param order - The declared keys in layout order.
 * @returns Own declared keys in layout order, followed by enumerable extras.
 */
export function readDeclaredKeySnapshot(source: object, declared: ReadonlyMap<string, unknown>, order: readonly string[]): string[] {
  const keys: string[] = [];
  for (let orderIndex = 0; orderIndex < order.length; orderIndex++)
    if (hasOwnProperty(source, order[orderIndex])) keys.push(order[orderIndex]);
  const enumerable = Object.keys(source);
  for (let enumerableIndex = 0; enumerableIndex < enumerable.length; enumerableIndex++)
    if (!declared.has(enumerable[enumerableIndex])) keys.push(enumerable[enumerableIndex]);
  return keys;
}
