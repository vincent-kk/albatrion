import type { Template } from './types';

/**
 * Identify a structural array with fixed positions, homogeneous items, or both.
 * @param template - The schema at a value's address, when known.
 * @returns Whether the template describes addressed array positions.
 */
export function isArrayTemplate(template: Template | undefined): boolean {
  return template?.prefixItems !== undefined || template?.items !== undefined;
}
