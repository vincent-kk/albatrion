import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

/** Definition containers the generator writes. */
const CONTAINERS = ['$defs', 'definitions'];

/**
 * Copy a document with the definition container of the root and of every embedded `$id`
 * resource moved to the given location, and every `#`-rooted reference into such a
 * container rewritten to that location. A member named like a container elsewhere, such as a
 * property named `definitions`, stays where it is, and so do references to it.
 * @param schema - Document root or embedded resource root whose references into containers are
 *   `#`-rooted in their resource.
 * @param location - Plain keys of the new container relative to the resource.
 * @returns A fresh document the validators apply as the original, with no definition container
 *   under a keyword.
 */
export const moveDefinitionsContainer = (
  schema: BlueprintSchema,
  location: readonly [string, ...string[]],
): BlueprintSchema => {
  if (typeof schema === 'boolean') return schema;
  const prefix = `#/${location.join('/')}/`;
  const copy: Dictionary<unknown> = {};
  /** Copy data and rewrite references, moving containers only at resource roots. */
  const moveValue = (value: unknown): unknown => {
    if (isArray(value)) return value.map(moveValue);
    if (!isPlainObject<Dictionary<unknown>>(value)) return value;
    if (typeof value.$id === 'string')
      return moveDefinitionsContainer(value, location);
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        moveMember(key, child),
      ]),
    );
  };
  /** Rewrite a string reference to the moved container or copy an ordinary member. */
  const moveMember = (key: string, value: unknown): unknown => {
    if (key !== '$ref' || typeof value !== 'string') return moveValue(value);
    const container = CONTAINERS.find((name) => value.startsWith(`#/${name}/`));
    return container ? prefix + value.slice(container.length + 3) : value;
  };
  for (const [key, child] of Object.entries(schema)) {
    if (CONTAINERS.includes(key)) {
      const [first, ...rest] = location;
      copy[first] = rest.reduceRight<unknown>(
        (entry, name) => ({ [name]: entry }),
        moveValue(child),
      );
    } else copy[key] = moveMember(key, child);
  }
  return copy;
};
