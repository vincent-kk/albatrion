import { isPlainObject } from '@winglet/common-utils/filter';

import type { FieldNode } from '@/schema-form/core/surface';

import { listSchemas } from './listSchemas';

/** What a check of the arrays of a form found. */
export interface CheckedSources {
  /** How many live arrays were looked at. */
  readonly arrays: number;
  /** The values the arrays show and their source does not hold. */
  readonly uncovered: readonly string[];
}

/** Tell the address of the declaration of a field from the address of the field. */
const generalize = (path: string): string =>
  path.replace(/\/\d+(?=\/|$)/g, '/*');

/**
 * Create the check that every value an array shows comes from its `source`. A default, a formula or a handler gives a
 * value that was never written, so what they can give is left out.
 * @param schema - The schema of the form.
 * @returns Looks at every live array of the form.
 */
export function createSourceCheck(
  schema: Readonly<Record<string, unknown>>,
): (root: FieldNode) => CheckedSources {
  const calculated = new Set(
    listSchemas(schema as Record<string, unknown>).flatMap(
      ([path, { controls, ...declared }]) =>
        declared.default !== undefined || controls?.derived ? [path] : [],
    ),
  );
  const listUncovered = (
    shown: unknown,
    source: unknown,
    path: string,
  ): string[] => {
    if (shown === undefined || shown === null) return [];
    if (calculated.has(generalize(path))) return [];
    if (Array.isArray(shown))
      return Array.isArray(source)
        ? shown.flatMap((row, place) =>
            listUncovered(row, source[place], path + '/' + place),
          )
        : [path + ' has no list as its source'];
    if (isPlainObject(shown)) {
      const held: Record<string, unknown> = isPlainObject(source) ? source : {};
      return Object.entries(shown).flatMap(([name, value]) =>
        listUncovered(value, held[name], path + '/' + name),
      );
    }
    // A field shows a written value in its own type: 7 for "7".
    return String(shown) === String(source) || Number(shown) === Number(source)
      ? []
      : [path + ' shows ' + String(shown) + ', its source ' + String(source)];
  };
  return (root) => {
    const nodes = [root];
    for (const node of nodes) nodes.push(...(node.children ?? []));
    const arrays = nodes.filter(({ type }) => type === 'array');
    return {
      arrays: arrays.length,
      uncovered: arrays.flatMap(({ outputValue, source, path }) =>
        listUncovered(outputValue, source, path),
      ),
    };
  };
}
