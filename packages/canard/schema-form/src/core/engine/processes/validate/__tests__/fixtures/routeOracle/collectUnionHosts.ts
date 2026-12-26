import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

/**
 * Collect the discriminated union hosts a generated schema holds: objects whose `oneOf` or
 * `anyOf` branches each fix `kind` with `const`, as every branch the generator writes for a host does.
 * @param schema - Any part of a generated schema.
 * @param hosts - Hosts found so far; extended in place.
 * @returns `hosts`.
 */
export const collectUnionHosts = (
  schema: unknown,
  hosts: Dictionary<unknown>[] = [],
): Dictionary<unknown>[] => {
  if (isArray(schema))
    for (const entry of schema) collectUnionHosts(entry, hosts);
  if (!isPlainObject(schema)) return hosts;
  const branches = schema.oneOf ?? schema.anyOf;
  if (isArray(branches) && branches.every(isKindBranch)) hosts.push(schema);
  for (const value of Object.values(schema)) collectUnionHosts(value, hosts);
  return hosts;
};

/**
 * Report whether a branch fixes `kind` with `const`.
 * @param branch - One union branch.
 * @returns True for a branch of a generated host.
 */
const isKindBranch = (branch: unknown): boolean =>
  isPlainObject(branch) &&
  isPlainObject(branch.properties) &&
  isPlainObject(branch.properties.kind) &&
  branch.properties.kind.const !== undefined;
