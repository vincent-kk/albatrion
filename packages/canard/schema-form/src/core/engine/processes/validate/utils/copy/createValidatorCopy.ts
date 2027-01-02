import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary } from '@aileron/declare';

import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { BlueprintSchema } from '../../../../structures/blueprint';
import { SCHEMA_GROUP } from '../../../../foundations/constants/schemaGroup';
import {
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../../foundations/constants/schemaKeywords';
import {
  VALIDATOR_COPY_KIND_DATA,
  VALIDATOR_COPY_KIND_MAP,
  VALIDATOR_COPY_KIND_SCHEMA,
} from '../../constants/validatorCopy';

/** Form groups are excluded together without maintaining a second vocabulary. */
const FORM_GROUP_KEYS: readonly string[] = Object.values(SCHEMA_GROUP);

/** Schema-valued keyword slots traversed as schemas rather than annotation data. */
const SCHEMA_KEYS = new Set(SCHEMA_SINGLE_KEYWORDS);

/** Object maps whose values are authored subschemas. */
const SCHEMA_MAP_KEYS = new Set(SCHEMA_MAP_KEYWORDS);

/** Ordered arrays whose entries are authored subschemas. */
const SCHEMA_ARRAY_KEYS = new Set(SCHEMA_LIST_KEYWORDS);

/** Tell the rows of a tuple, whose places a validator counts. */
const isTuple = (key: string, value: unknown): value is readonly unknown[] =>
  (key === SCHEMA_KEYWORD_PREFIX_ITEMS || key === SCHEMA_KEYWORD_ITEMS) &&
  isArray(value);

/**
 * Deep-copy authored schema data while excluding form extensions at schema positions. A place of a tuple that is left out takes any
 * value, so the rows behind it keep their places.
 * @param authored - Root schema whose nested annotation data must remain intact.
 * @returns An independent validator input without rewriting required fields.
 */
export const createValidatorCopy = (
  authored: BlueprintSchema,
): BlueprintSchema => {
  if (typeof authored !== 'object' || authored === null) return authored;
  const copy: Dictionary<unknown> = {};
  const copiesByKind = {
    schema: new Map<object, object>([[authored, copy]]),
    map: new Map<object, object>(),
    array: new Map<object, object>(),
    data: new Map<object, object>(),
  };
  const pending: {
    source: object;
    target: object;
    kind: 'schema' | 'map' | 'array' | 'data';
  }[] = [{ source: authored, target: copy, kind: VALIDATOR_COPY_KIND_SCHEMA }];
  while (pending.length) {
    const current = pending.pop();
    if (!current) continue;
    for (const [key, value] of Object.entries(current.source)) {
      if (
        current.kind === VALIDATOR_COPY_KIND_SCHEMA &&
        FORM_GROUP_KEYS.includes(key)
      )
        continue;
      const childKind =
        current.kind === VALIDATOR_COPY_KIND_SCHEMA
          ? SCHEMA_KEYS.has(key)
            ? isArray(value)
              ? SCHEMA_TYPE_ARRAY
              : VALIDATOR_COPY_KIND_SCHEMA
            : SCHEMA_MAP_KEYS.has(key)
              ? VALIDATOR_COPY_KIND_MAP
              : SCHEMA_ARRAY_KEYS.has(key)
                ? SCHEMA_TYPE_ARRAY
                : VALIDATOR_COPY_KIND_DATA
          : current.kind === VALIDATOR_COPY_KIND_MAP ||
              current.kind === SCHEMA_TYPE_ARRAY
            ? VALIDATOR_COPY_KIND_SCHEMA
            : VALIDATOR_COPY_KIND_DATA;
      if (value === null || typeof value !== 'object') {
        Object.defineProperty(current.target, key, {
          value,
          enumerable: true,
          configurable: true,
          writable: true,
        });
        continue;
      }
      let child = copiesByKind[childKind].get(value);
      if (!child) {
        child = isArray(value) ? [] : {};
        copiesByKind[childKind].set(value, child);
        pending.push({
          source:
            current.kind === VALIDATOR_COPY_KIND_SCHEMA && isTuple(key, value)
              ? Array.from(value, (row) => (row === undefined ? {} : row))
              : value,
          target: child,
          kind: childKind,
        });
      }
      Object.defineProperty(current.target, key, {
        value: child,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
  }
  return copy;
};
