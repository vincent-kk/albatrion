import type { FieldPath } from '../../../types/address';

/**
 * Index every concrete value supplied by one accepted reference write.
 * @param scope - Current token path of the effective payload
 * @param value - Raw caller or rule payload, after reference copy and protection
 * @returns Individual places supplied by that write
 */
export const collectSuppliedPaths = (
  scope: FieldPath,
  value: unknown,
): FieldPath[] => {
  const paths: FieldPath[] = [];
  const pending = [{ path: scope, value }];
  for (const { path, value: current } of pending) {
    if (current === undefined) continue;
    paths.push(path);
    if (current === null || typeof current !== 'object') continue;
    for (const [key, child] of Object.entries(current))
      pending.push({
        path: [...path, Array.isArray(current) ? Number(key) : key],
        value: child,
      });
  }
  return paths;
};
