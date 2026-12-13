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
  for (let i = 0; i < order.length; i++)
    if (hasOwnProperty(source, order[i])) keys.push(order[i]);
  const enumerable = Object.keys(source);
  for (let i = 0; i < enumerable.length; i++)
    if (!declared.has(enumerable[i])) keys.push(enumerable[i]);
  return keys;
}
