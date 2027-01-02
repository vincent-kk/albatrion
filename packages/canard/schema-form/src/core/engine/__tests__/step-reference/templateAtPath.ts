import { append } from './append';
import { arrayItemTemplate } from './arrayItemTemplate';
import { selectedContainer } from './selectedContainer';
import type { Reading, Template } from './types';
import { decodeToken } from './decodeToken';

/**
 * Find the authored schema at a canonical path, including fixed array positions.
 * @param root - Compiled form structure.
 * @param path - Absolute JSON Pointer, with an empty root path.
 * @param readings - Selected containers that resolve a key shared by two kinds.
 * @returns The template, or undefined for undeclared opaque data.
 */
export function templateAtPath(
  root: Template,
  path: string,
  readings?: ReadonlyMap<string, Reading>,
): Template | undefined {
  if (path === '') return root;
  let template: Template | undefined = root;
  let owner = '';
  for (const token of path.slice(1).split('/')) {
    if (!template) return undefined;
    const key = decodeToken(token);
    const named: Template | undefined = template.properties.get(key);
    const item: Template | undefined = /^(0|[1-9][0-9]*)$/.test(key)
      ? arrayItemTemplate(template, Number(key))
      : undefined;
    template =
      selectedContainer(readings?.get(owner)?.types) === 'array'
        ? (item ?? named)
        : (named ?? item);
    owner = append(owner, key);
  }
  return template;
}
