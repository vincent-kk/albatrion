import { arrayItemTemplate } from './arrayItemTemplate';
import type { Template } from './types';

/**
 * Find the authored schema at a canonical path, including fixed array positions.
 * @param root - Compiled form structure.
 * @param path - Absolute JSON Pointer, with an empty root path.
 * @returns The template, or undefined for undeclared opaque data.
 */
export function templateAtPath(
  root: Template,
  path: string,
): Template | undefined {
  if (path === '') return root;
  let template: Template | undefined = root;
  for (const token of path.slice(1).split('/')) {
    if (!template) return undefined;
    const key = token.replace(/~1/g, '/').replace(/~0/g, '~');
    template =
      template.properties.get(key) ?? arrayItemTemplate(template, Number(key));
  }
  return template;
}
