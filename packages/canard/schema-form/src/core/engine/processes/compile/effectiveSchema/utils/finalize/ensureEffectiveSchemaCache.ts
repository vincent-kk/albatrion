import type { Optional } from '@aileron/declare';

import {
  EFFECTIVE_SCHEMA_MODE_RUNTIME,
} from '@/schema-form/core/constants/effectiveSchemaMode';

import { getHostDerived } from '../../../../../foundations/utils/cache/derivedRecords';
import type {
  BlueprintNode,
  EffectiveSchema,
} from '../../../../../structures/blueprint';
import type {
  EffectiveSchemaCacheEntry,
  EffectiveSchemaMemo,
  EffectiveSchemaOptions,
} from '../../types/options';

/**
 * Create a memo partition when its error or renderer policy is first encountered.
 * Initial and later partitions keep the same append order and reuse existing memo arrays.
 * @param memo - Weak node map owned by the caller or merger module.
 * @param node - Identity whose authored declarations remain immutable.
 * @param options - Static/runtime mode and atomic predicate identity.
 * @returns The partition's mutable result map; inserts a partition when absent.
 */
export const ensureEffectiveSchemaCache = (
  memo: Optional<EffectiveSchemaMemo>,
  node: BlueprintNode,
  options: EffectiveSchemaOptions,
): Map<string, EffectiveSchema> => {
  const mode = options.mode ?? EFFECTIVE_SCHEMA_MODE_RUNTIME;
  const record =
    memo === undefined
      ? getHostDerived<'effectiveSchemaMemo', EffectiveSchemaCacheEntry[]>(node)
      : undefined;
  const entries = memo?.get(node) ?? record?.effectiveSchemaMemo;
  const found = entries?.find(
    (entry) => entry.mode === mode && entry.isAtomic === options.isAtomic,
  );
  if (found) return found.schemas;
  const schemas = new Map<string, EffectiveSchema>();
  const partition = { mode, isAtomic: options.isAtomic, schemas };
  const partitions = entries ?? [partition];
  entries?.push(partition);
  if (memo) memo.set(node, partitions);
  else if (record) record.effectiveSchemaMemo = partitions;
  return schemas;
};
