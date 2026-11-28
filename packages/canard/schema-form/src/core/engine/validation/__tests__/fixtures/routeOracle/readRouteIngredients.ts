import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { KEYWORD_DEFINITION_NAMES } from './addKeywordNamedDefinition';

/** Applicators the form binds no fragment under. */
const UNTRACKED = [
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
];

/** Keywords whose value maps names to schemas. */
const SCHEMA_MAPS = [
  'properties',
  'patternProperties',
  'dependentSchemas',
  'dependencies',
  '$defs',
  'definitions',
];

/** Property names equal to keywords a schema path also holds. */
const KEYWORD_NAMES = ['oneOf', 'items', 'properties', '$defs', 'definitions'];

/** Every ingredient the generated schemas must contain, in report order. */
export const ROUTE_INGREDIENTS = [
  'union at the root',
  'union on a property',
  'union on array items',
  'union at a tuple position',
  'union inside a branch',
  'union inside a definition',
  'union with a discriminator',
  'union without a discriminator',
  'oneOf',
  'anyOf',
  'reference to a definition',
  'reference into a definition',
  'reference into a branch',
  'reference to the root',
  'recursive reference',
  'reference chain',
  'reference with sibling keywords',
  'two references to one target at one node',
  'one target referenced at two nodes',
  'one definition referenced from two branches of one union',
  ...UNTRACKED.map((keyword) => `untracked ${keyword}`),
  'untracked applicator holding a leaf constraint',
  'untracked applicator holding a union',
  'untracked applicator holding a reference',
  'property named like a keyword',
  'property name with a slash, tilde, percent sign or space',
  'property name with a non-ASCII letter',
  'embedded resource with a root definition name',
  'root definition named like a child keyword',
  'required',
  'additionalProperties false',
  'pattern',
  'minLength',
  'const',
] as const;

/** One ingredient of a generated schema. */
export type RouteIngredient = (typeof ROUTE_INGREDIENTS)[number];

/**
 * Read which ingredients one authored schema contains, from the schema alone and not from the
 * generator's draws, so a generator that stops producing an ingredient is seen.
 * @param root - Authored schema; only `#`-rooted references are resolved, against the root.
 * @returns The ingredients present, each once.
 */
export const readRouteIngredients = (root: unknown): Set<RouteIngredient> => {
  const found = new Set<RouteIngredient>();
  const references = new Map<string, number>();
  const rootDefinitions = isPlainObject(root)
    ? [
        ...Object.keys(isPlainObject(root.$defs) ? root.$defs : {}),
        ...Object.keys(isPlainObject(root.definitions) ? root.definitions : {}),
      ]
    : [];
  const resolve = (reference: string): unknown => {
    let target: unknown = root;
    for (const segment of reference.slice(2).split('/').filter(Boolean))
      target = isPlainObject(target)
        ? target[
            decodeURIComponent(segment).replace(/~1/g, '/').replace(/~0/g, '~')
          ]
        : isArray(target)
          ? target[Number(segment)]
          : undefined;
    return target;
  };
  const referencesUnder = (schema: unknown, into: Set<string>) => {
    if (isArray(schema))
      for (const entry of schema) referencesUnder(entry, into);
    else if (isPlainObject(schema)) {
      if (typeof schema.$ref === 'string') into.add(schema.$ref);
      for (const value of Object.values(schema)) referencesUnder(value, into);
    }
  };
  const visit = (
    schema: unknown,
    path: readonly string[],
    isInBranch: boolean,
    isInDefinition: boolean,
    isUntracked: boolean,
  ) => {
    if (!isPlainObject(schema)) return;
    const record: Dictionary<unknown> = schema;
    const last = path[path.length - 1];
    const parent = path[path.length - 2];
    for (const keyword of ['oneOf', 'anyOf'] as const) {
      const branches = record[keyword];
      if (!isArray(branches)) continue;
      found.add(keyword);
      if (path.length === 0) found.add('union at the root');
      if (parent === 'properties') found.add('union on a property');
      if (last === 'items') found.add('union on array items');
      if (
        (parent === 'items' || parent === 'prefixItems') &&
        /^\d+$/.test(last)
      )
        found.add('union at a tuple position');
      if (isInBranch) found.add('union inside a branch');
      if (isInDefinition) found.add('union inside a definition');
      if (isUntracked) found.add('untracked applicator holding a union');
      found.add(
        isPlainObject(record.controls) && record.controls.discriminator
          ? 'union with a discriminator'
          : 'union without a discriminator',
      );
      const seen = new Set<string>();
      for (const branch of branches) {
        const own = new Set<string>();
        referencesUnder(branch, own);
        for (const reference of own)
          if (seen.has(reference))
            found.add(
              'one definition referenced from two branches of one union',
            );
          else seen.add(reference);
      }
    }
    const reference = record.$ref;
    if (typeof reference === 'string') {
      references.set(reference, (references.get(reference) ?? 0) + 1);
      const pointer = `#${path.map((token) => `/${token}`).join('')}`;
      if (reference === '#') found.add('reference to the root');
      else if (/^#\/(\$defs|definitions)\/[^/]+$/.test(reference))
        found.add('reference to a definition');
      else if (/^#\/(\$defs|definitions)\//.test(reference))
        found.add('reference into a definition');
      if (/\/(oneOf|anyOf)\/\d+\//.test(reference))
        found.add('reference into a branch');
      if (
        reference === '#' ||
        pointer.startsWith(`${decodeURIComponent(reference)}/`)
      )
        found.add('recursive reference');
      if (Object.keys(record).length > 1)
        found.add('reference with sibling keywords');
      if (
        isArray(record.allOf) &&
        record.allOf.some(
          (entry) => isPlainObject(entry) && entry.$ref === reference,
        )
      )
        found.add('two references to one target at one node');
      const target = reference.startsWith('#') ? resolve(reference) : undefined;
      if (isPlainObject(target) && typeof target.$ref === 'string')
        found.add('reference chain');
      if (isUntracked) found.add('untracked applicator holding a reference');
    }
    if (typeof record.pattern === 'string') found.add('pattern');
    if (typeof record.minLength === 'number') found.add('minLength');
    if (record.const !== undefined) found.add('const');
    if (
      isUntracked &&
      (record.pattern !== undefined ||
        record.minLength !== undefined ||
        record.maxLength !== undefined ||
        record.const !== undefined)
    )
      found.add('untracked applicator holding a leaf constraint');
    if (isArray(record.required)) found.add('required');
    if (record.additionalProperties === false)
      found.add('additionalProperties false');
    if (typeof record.$id === 'string' && path.length) {
      const own = [
        ...Object.keys(isPlainObject(record.$defs) ? record.$defs : {}),
        ...Object.keys(
          isPlainObject(record.definitions) ? record.definitions : {},
        ),
      ];
      if (own.some((name) => rootDefinitions.includes(name)))
        found.add('embedded resource with a root definition name');
    }
    if (isPlainObject(record.properties))
      for (const name of Object.keys(record.properties)) {
        if (KEYWORD_NAMES.includes(name))
          found.add('property named like a keyword');
        if (/[/~% ]/.test(name))
          found.add('property name with a slash, tilde, percent sign or space');
        if (/[^\x00-\x7f]/.test(name))
          found.add('property name with a non-ASCII letter');
      }
    for (const [key, value] of Object.entries(record)) {
      const isUntrackedKey = UNTRACKED.includes(key);
      if (isUntrackedKey && value !== false && value !== true)
        found.add(`untracked ${key}` as RouteIngredient);
      const isUnion = key === 'oneOf' || key === 'anyOf';
      const isDefinitions = key === '$defs' || key === 'definitions';
      const step = (sub: unknown, tokens: readonly string[]) =>
        visit(
          sub,
          [...path, ...tokens],
          isInBranch || isUnion,
          isInDefinition || isDefinitions,
          isUntracked || isUntrackedKey,
        );
      if (SCHEMA_MAPS.includes(key) && isPlainObject(value))
        for (const [name, sub] of Object.entries(value))
          step(sub, [key, name.replace(/~/g, '~0').replace(/\//g, '~1')]);
      else if (isArray(value))
        value.forEach((sub, index) => step(sub, [key, String(index)]));
      else if (isPlainObject(value) && key !== 'controls') step(value, [key]);
    }
  };
  visit(root, [], false, false, false);
  if (rootDefinitions.some((name) => KEYWORD_DEFINITION_NAMES.includes(name)))
    found.add('root definition named like a child keyword');
  for (const count of references.values())
    if (count > 1) found.add('one target referenced at two nodes');
  return found;
};
