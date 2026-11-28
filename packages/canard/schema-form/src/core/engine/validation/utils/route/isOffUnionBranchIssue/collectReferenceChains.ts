import { isArray } from '@winglet/common-utils/filter';

import {
  appendSegment,
  parseStandardPointer,
} from '@/schema-form/helpers/jsonPointer';

import {
  type BlueprintSchema,
  createReferenceResolver,
} from '../../../../blueprint';
import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../../constants/schemaKeywords';
import { isSchemaValue } from './isSchemaValue';
import type { ReadingBase } from './routeIndex';
import { SCHEMA_STEPS } from './schemaSteps';
import { toRestKey } from './toRestKey';

/** One `$ref` occurrence of the authored document with the objects it leads to. */
export interface ReferenceOccurrence {
  /** Canonical pointer of the object holding the `$ref`. */
  readonly pointer: string;
  /** Whether the holder lies under an applicator the blueprint binds nothing for. */
  readonly isUnderUntracked: boolean;
  /** Key of the decoded segments of the written reference when it is `#`-rooted, else null. */
  readonly key: string | null;
  /** The target, then the target of the target while it holds a `$ref`; each object once. */
  readonly chain: readonly ReadingBase[];
}

/**
 * Scan the authored document for every `$ref` occurrence, each resolved in the resource it is
 * written in by the analysis resolver, following targets that hold a `$ref` again.
 * @param root - Authored root document.
 * @returns The occurrences, or null when the resolver cannot resolve one of them or the
 *   document holds a `$dynamicRef` or `$recursiveRef`, whose applications the blueprint never binds.
 */
export const collectReferenceChains = (
  root: BlueprintSchema,
): ReferenceOccurrence[] | null => {
  const resolve = createReferenceResolver(root);
  const occurrences: ReferenceOccurrence[] = [];
  const pending: [BlueprintSchema, string, boolean, ReadonlySet<object>][] = [
    [root, '#', false, new Set()],
  ];
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const [schema, pointer, isUnderUntracked, ancestors] = entry;
    if (typeof schema !== 'object' || ancestors.has(schema)) continue;
    if (
      typeof schema.$dynamicRef === 'string' ||
      typeof schema.$recursiveRef === 'string'
    )
      return null;
    const reference: unknown = schema.$ref;
    if (typeof reference === 'string') {
      const chain: ReadingBase[] = [];
      let target = resolve(reference, pointer);
      while (
        target &&
        !chain.some((link) => link.pointer === target?.schemaPath)
      ) {
        chain.push({
          schema: target.schema,
          pointer: target.schemaPath,
          isRootWithoutReference: false,
        });
        const next: unknown =
          typeof target.schema === 'object' ? target.schema.$ref : undefined;
        if (typeof next !== 'string') break;
        target = resolve(next, target.schemaPath);
      }
      if (!target) return null;
      occurrences.push({
        pointer,
        isUnderUntracked,
        key: readReferenceKey(reference),
        chain,
      });
    }
    const lineage = new Set(ancestors).add(schema);
    const add = (child: unknown, path: string, keyword: string) => {
      if (isSchemaValue(child))
        pending.push([
          child,
          path,
          isUnderUntracked || SCHEMA_STEPS.get(keyword)?.isTracked === false,
          lineage,
        ]);
    };
    for (const keyword of SCHEMA_SINGLE_KEYWORDS) {
      const value: unknown = schema[keyword];
      const path = appendSegment(pointer, keyword);
      if (isArray(value))
        value.forEach((child, index) =>
          add(child, appendSegment(path, index), keyword),
        );
      else add(value, path, keyword);
    }
    for (const keyword of SCHEMA_LIST_KEYWORDS) {
      const value: unknown = schema[keyword];
      if (isArray(value))
        value.forEach((child, index) =>
          add(
            child,
            appendSegment(appendSegment(pointer, keyword), index),
            keyword,
          ),
        );
    }
    for (const keyword of SCHEMA_MAP_KEYWORDS) {
      const value: unknown = schema[keyword];
      if (value && typeof value === 'object' && !isArray(value))
        for (const [name, child] of Object.entries(value))
          add(
            child,
            appendSegment(appendSegment(pointer, keyword), name),
            keyword,
          );
    }
  }
  return occurrences;
};

/**
 * Key a written reference by its decoded segments, as a validator writes it into a location.
 * @param reference - The `$ref` string as authored.
 * @returns The key, or null when the reference is not a `#`-rooted pointer.
 */
const readReferenceKey = (reference: string): string | null => {
  if (reference[0] !== '#') return null;
  try {
    return toRestKey(parseStandardPointer(reference));
  } catch {
    return null;
  }
};
