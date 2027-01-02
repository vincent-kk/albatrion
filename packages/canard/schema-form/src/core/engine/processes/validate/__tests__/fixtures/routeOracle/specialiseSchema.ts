import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Dictionary } from '@aileron/declare';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import type { UnionSelection } from './readUnionSelection';
import type { RouteOracleDialect } from './routeOracleValidators';

/** Applicators evaluated against the same instance as the schema that holds them, whose subschemas the form binds. */
const IN_PLACE_SINGLE = new Set(['then', 'else']);

/** Applicators the form binds no fragment under; their subschemas are evaluated as authored. */
const UNTRACKED = new Set([
  'if',
  'not',
  'patternProperties',
  'additionalProperties',
  'contains',
  'propertyNames',
  'dependentSchemas',
  'dependencies',
  'unevaluatedProperties',
  'unevaluatedItems',
]);

/** Array keywords rebuilt as one position per array element. */
const ARRAY_KEYWORDS = new Set(['items', 'prefixItems', 'additionalItems']);

/** Base URI given to the authored copy when the authored root declares no `$id`. */
const AUTHORED_ID = 'https://route-oracle.invalid/authored';

/** Calls so far; numbers each authored copy's base URI so copies of different schemas never share one in a validator instance. */
let copyCount = 0;

/** Name of the authored copy under the specialised root's `definitions`. */
const AUTHORED_KEY = 'routeOracleAuthored';

/**
 * Report whether a schema value holds a `$ref` or an `$id` at any depth.
 * @param schema - Schema value an untracked applicator holds.
 * @returns True when the value cannot be copied into another document unchanged.
 */
const isAnchored = (schema: unknown): boolean =>
  isArray(schema)
    ? schema.some(isAnchored)
    : isPlainObject(schema) &&
      (hasOwnProperty(schema, '$ref') ||
        hasOwnProperty(schema, '$id') ||
        Object.values(schema).some(isAnchored));

/**
 * Omit the moved container while preserving siblings along its path.
 * @param value - Value at the current path prefix.
 * @param path - Remaining container keys.
 * @returns A copy without the container, or the original when the path is absent.
 */
const omitContainer = (value: unknown, path: readonly string[]): unknown => {
  if (!isPlainObject(value)) return value;
  const [key, ...rest] = path;
  if (key === undefined || !hasOwnProperty(value, key)) return value;
  const { [key]: child, ...siblings } = value;
  return rest.length
    ? { ...siblings, [key]: omitContainer(child, rest) }
    : siblings;
};

/**
 * Build the schema specialised to one value: every `$ref` points to its own copy of the
 * target for the instance it applies to, so recursion ends where the value ends, and every
 * union whose host commits branches keeps those branches alone. A host that commits no branch
 * keeps the whole union. Reference siblings, keyword names and the union
 * keyword itself stay, so the validator reports the same keywords at the same instances.
 *
 * Every schema under an applicator the form binds nothing for (`if`, `not`,
 * `patternProperties`, `additionalProperties`, `contains`, `propertyNames`,
 * `dependentSchemas`, `dependencies`, `unevaluatedProperties`, `unevaluatedItems`) is kept as
 * authored: copied when it holds no `$ref` or `$id`, else replaced by a reference to its place
 * in an unchanged copy of the authored document carried under `definitions`, so its references
 * resolve exactly as authored. An embedded `$id` resource is specialised like the root: its
 * references are resolved against its own base URI and its `$id` is dropped from the copy.
 *
 * What this truth cannot see: a union the form hosts no selection for (one under an untracked
 * applicator, or one whose host node does not exist or commits no branch) keeps
 * every branch, so an issue of such a union's other branches counts as a truth issue; `$anchor`,
 * `$dynamicRef`, `$recursiveRef` and references to another document are not resolved; an
 * in-place reference cycle, which no validator can evaluate, has no truth.
 * @param root - Authored root schema.
 * @param value - Emitted value the form validates.
 * @param select - Committed branch per occurrence and authored branch array.
 * @param dialect - Tuple keyword family of the validator that will compile the result.
 * @param definitionPath - Moved container relative to each resource, already preserved in the authored copy.
 * @returns A new root schema that shares no subschema with `root`.
 * @throws Error for a reference that names no schema of the document, or an in-place reference cycle.
 */
export const specialiseSchema = (
  root: unknown,
  value: unknown,
  select: UnionSelection,
  dialect: RouteOracleDialect,
  definitionPath?: readonly string[],
): BlueprintSchema => {
  const authoredId =
    isPlainObject(root) && typeof root.$id === 'string'
      ? root.$id.split('#')[0]
      : `${AUTHORED_ID}/${copyCount++}`;
  const resources = new Map<string, unknown>([[authoredId, root]]);
  const bases = new Map<object, string>();
  const locations = new Map<object, string>();
  const index = (schema: unknown, base: string, pointer: string) => {
    if (!isPlainObject(schema) && !isArray(schema)) return;
    let own = base;
    let at = pointer;
    const id = isArray(schema) || schema === root ? undefined : schema.$id;
    if (typeof id === 'string') {
      own = new URL(id, base).href.split('#')[0];
      resources.set(own, schema);
      at = '';
    }
    if (bases.has(schema)) return;
    bases.set(schema, own);
    locations.set(schema, `${own}#${at}`);
    for (const [key, sub] of Object.entries(schema))
      index(
        sub,
        own,
        `${at}/${encodeURIComponent(key.replace(/~/g, '~0').replace(/\//g, '~1'))}`,
      );
  };
  index(root, authoredId, '');
  const resolve = (reference: unknown, base: string): unknown => {
    if (typeof reference !== 'string')
      throw new Error(`Unsupported reference ${String(reference)}`);
    const [uri, fragment = ''] = new URL(reference, base).href.split('#');
    let target = resources.get(uri);
    if (target === undefined || (fragment && !fragment.startsWith('/')))
      throw new Error(`Unsupported reference ${reference}`);
    for (const segment of fragment.split('/').slice(1)) {
      const key = decodeURIComponent(segment)
        .replace(/~1/g, '/')
        .replace(/~0/g, '~');
      target =
        isPlainObject(target) || isArray(target)
          ? Reflect.get(target, key)
          : undefined;
    }
    if (target === undefined)
      throw new Error(`Unsupported reference ${reference}`);
    return target;
  };
  const definitions: Dictionary<unknown> = {};
  let count = 0;
  let isAuthoredUsed = false;
  const keepAuthored = (schema: unknown): unknown => {
    if (!isAnchored(schema)) return schema;
    if (isArray(schema)) return schema.map(keepAuthored);
    if (!isPlainObject(schema)) return schema;
    isAuthoredUsed = true;
    return { $ref: locations.get(schema) };
  };
  const keepEntries = (sub: unknown): unknown => {
    if (!isPlainObject(sub)) return keepAuthored(sub);
    const map: Dictionary<unknown> = {};
    for (const [name, entry] of Object.entries(sub))
      map[name] = keepAuthored(entry);
    return map;
  };
  const entered = new Map<object, Set<string>>();
  const visit = (
    schema: unknown,
    data: unknown,
    path: string,
  ): BlueprintSchema => {
    if (typeof schema === 'boolean') return schema;
    if (!isPlainObject(schema)) throw new Error(`No schema at ${path}`);
    const paths = entered.get(schema) ?? new Set<string>();
    if (paths.has(path)) throw new Error(`In-place reference cycle at ${path}`);
    entered.set(schema, paths.add(path));
    const base = bases.get(schema) ?? authoredId;
    const container =
      schema === root || typeof schema.$id === 'string'
        ? definitionPath
        : undefined;
    try {
      const out: Dictionary<unknown> = {};
      for (const [key, sub] of Object.entries(schema)) {
        if (
          key === '$defs' ||
          key === 'definitions' ||
          key === '$id' ||
          (key === container?.[0] && container.length === 1) ||
          ARRAY_KEYWORDS.has(key)
        )
          continue;
        if (key === '$ref') {
          const name = `instance${count++}`;
          definitions[name] = visit(resolve(sub, base), data, path);
          out.$ref = `#/$defs/${name}`;
        } else if (IN_PLACE_SINGLE.has(key)) out[key] = visit(sub, data, path);
        else if (key === 'allOf' && isArray(sub))
          out[key] = sub.map((entry) => visit(entry, data, path));
        else if ((key === 'oneOf' || key === 'anyOf') && isArray(sub)) {
          const kept = select(path, sub);
          out[key] = (kept.length ? kept.map((index) => sub[index]) : sub).map(
            (entry) => visit(entry, data, path),
          );
        } else if (key === 'properties' && isPlainObject(sub)) {
          const map: Dictionary<unknown> = {};
          for (const [name, entry] of Object.entries(sub))
            map[name] =
              isPlainObject(data) && hasOwnProperty(data, name)
                ? visit(
                    entry,
                    data[name],
                    `${path}/${name.replace(/~/g, '~0').replace(/\//g, '~1')}`,
                  )
                : true;
          out[key] = map;
        } else if (
          key === 'patternProperties' ||
          key === 'dependentSchemas' ||
          key === 'dependencies'
        )
          out[key] = keepEntries(sub);
        else if (UNTRACKED.has(key)) out[key] = keepAuthored(sub);
        else
          out[key] =
            container && key === container[0]
              ? omitContainer(sub, container.slice(1))
              : sub;
      }
      if (isArray(data)) {
        const isTuple = dialect === '2020-12' || isArray(schema.items);
        const tupleKey = dialect === '2020-12' ? 'prefixItems' : 'items';
        const restKey =
          isTuple && dialect === 'draft-07' ? 'additionalItems' : 'items';
        const tuple = isTuple ? schema[tupleKey] : undefined;
        const prefix: readonly unknown[] = isArray(tuple) ? tuple : [];
        const rest = schema[restKey];
        const isRestShared = rest === undefined || typeof rest === 'boolean';
        const length = isRestShared
          ? Math.min(prefix.length, data.length)
          : data.length;
        const positions: unknown[] = [];
        for (let index = 0; index < length; index++)
          positions.push(
            visit(
              index < prefix.length ? prefix[index] : rest,
              data[index],
              `${path}/${index}`,
            ),
          );
        if (positions.length) out[tupleKey] = positions;
        if (isRestShared && rest !== undefined) out[restKey] = rest;
      }
      return out;
    } finally {
      paths.delete(path);
    }
  };
  const specialised = visit(root, value, '');
  if (typeof specialised === 'boolean' || (!count && !isAuthoredUsed))
    return specialised;
  return {
    ...specialised,
    ...(count ? { $defs: definitions } : {}),
    ...(isAuthoredUsed
      ? {
          definitions: {
            [AUTHORED_KEY]: isPlainObject(root)
              ? { ...structuredClone(root), $id: authoredId }
              : root,
          },
        }
      : {}),
  };
};
