import {
  JSONPointer as $,
  parseStandardPointer,
} from '@/schema-form/helpers/jsonPointer';

import type { createReferenceResolver } from '../../../../../compile';
import type { ReadingBase } from '../routeIndex';

/**
 * Follow a written reference to its target, and on while the target itself holds a `$ref`.
 * @param reference - The `$ref` string as authored.
 * @param pointer - Canonical pointer of the object holding it.
 * @param resolve - The analysis resolver of the document.
 * @returns Each object of the chain once, in order; null when a step is unresolved or read differently by a validator.
 */
export const followReference = (
  reference: string,
  pointer: string,
  resolve: ReturnType<typeof createReferenceResolver>,
): ReadingBase[] | null => {
  if (isReadDifferently(reference)) return null;
  const chain: ReadingBase[] = [];
  let target = resolve(reference, pointer);
  while (target) {
    const { schemaPath } = target;
    if (target.hasIntermediateReference) return null;
    if (chain.some((link) => link.pointer === schemaPath)) break;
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
  return chain;
};

/**
 * Report whether a written reference is one the validators and the form's resolver read
 * differently: a pointer whose last token is empty, which the form resolves to the member named
 * by the empty string, AJV 6 and 7 read `#/` as the root, AJV 6 reads `#/a/` as `#/a`, and AJV 8
 * refuses `#/`.
 * @param reference - The `$ref` string as authored.
 * @returns True when the reference is a `#`-rooted pointer whose last token is empty.
 */
const isReadDifferently = (reference: string): boolean => {
  if (reference[0] !== $.Fragment) return false;
  try {
    const segments = parseStandardPointer(reference);
    return segments[segments.length - 1] === $.Root;
  } catch {
    return false;
  }
};
