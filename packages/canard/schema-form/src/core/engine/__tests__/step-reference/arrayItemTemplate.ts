import type { Template } from './types';

/**
 * Resolve an array index to its own fixed schema or the homogeneous tail.
 * @param template - The containing array template.
 * @param index - A zero-based array position.
 * @returns The schema for the position, if it is supported by the array.
 */
export function arrayItemTemplate(
  template: Template,
  index: number,
): Template | undefined {
  return template.prefixItems?.[index] ?? template.items;
}
