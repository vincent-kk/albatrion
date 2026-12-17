import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Nullable } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * Find the occurrence at an instance depth along the evaluated path.
 * @param node - Occurrence the issue resolved to, on the evaluated path or its extension.
 * @param tokens - Decoded evaluated instance tokens.
 * @param depth - Wanted number of path segments.
 * @returns The ancestor or descendant at that depth, or null when no occurrence holds it.
 */
export const readHostAt = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  tokens: readonly string[],
  depth: number,
): Nullable<Self> => {
  let host: Nullable<Self> = node;
  while (host && host.depth > depth) host = host.__parent__;
  for (let level = host?.depth ?? depth; host && level < depth; level++) {
    const children: Nullable<Record<string, Self>> = host.__childrenByName__;
    host =
      children && hasOwnProperty(children, tokens[level])
        ? children[tokens[level]]
        : null;
  }
  return host;
};
