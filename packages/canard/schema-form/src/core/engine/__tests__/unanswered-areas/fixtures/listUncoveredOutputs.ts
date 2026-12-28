import { inspect } from 'node:util';

import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { FieldNode } from '@/schema-form/core/surface';

import { PRODUCT_CONVERSIONS } from '../../fixtures/productConversions';
import { listSchemas } from './listSchemas';

/** Tell whether a field can show a value for its source: the source itself, or what the product converts it to. */
const isReadFrom = (shown: unknown, source: unknown): boolean =>
  [
    source,
    PRODUCT_CONVERSIONS.asString(source),
    PRODUCT_CONVERSIONS.fallback(source),
  ].some((value) => Object.is(shown, value));

/** What a check of the arrays of a form found. */
export interface CheckedSources {
  /** How many shown values were compared with a source; a value left out does not count. */
  readonly compared: number;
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
  let compared = 0;
  const listUncovered = (
    shown: unknown,
    source: unknown,
    path: string,
  ): string[] => {
    if (shown === undefined) return [];
    if (calculated.has(generalize(path))) return [];
    if (isArray(shown))
      return isArray(source)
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
    compared++;
    return isReadFrom(shown, source)
      ? []
      : [path + ' shows ' + inspect(shown) + ', its source ' + inspect(source)];
  };
  return (root) => {
    compared = 0;
    const nodes = [root];
    for (const node of nodes) nodes.push(...(node.children ?? []));
    const uncovered = nodes.flatMap(({ type, outputValue, source, path }) =>
      type === 'array' ? listUncovered(outputValue, source, path) : [],
    );
    return { compared, uncovered };
  };
}
