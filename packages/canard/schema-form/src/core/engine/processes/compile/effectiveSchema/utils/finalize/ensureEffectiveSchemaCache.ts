import type { Optional } from '@aileron/declare';

import {
  EFFECTIVE_SCHEMA_MODE_RUNTIME,
} from '@/schema-form/core/constants/effectiveSchemaMode';

import { ANSWERS_LIMIT } from '../../../../../foundations/constants/answersLimit';
import { getHostDerived } from '../../../../../foundations/utils/cache/derivedRecords';
import { createInputMemo } from '../../../../../foundations/utils/cache/createInputMemo';
import type { BlueprintNode } from '../../../../../structures/blueprint';
import type {
  EffectiveSchemaCacheEntry,
  EffectiveSchemaMemo,
  EffectiveSchemaOptions,
  MergedResults,
} from '../../types/options';

/**
 * Create a memo partition when its error or renderer policy is first encountered.
 * Initial and later partitions keep the same append order and reuse existing memo arrays.
 * @param memo - Weak node map owned by the caller or merger module.
 * @param node - Identity whose authored declarations remain immutable.
 * @param options - Static/runtime mode, atomic predicate identity, and the inputs that tell a new partition what to forget.
 * @returns The partition's kept results; inserts a partition when absent.
 */
export const ensureEffectiveSchemaCache = (
  memo: Optional<EffectiveSchemaMemo>,
  node: BlueprintNode,
  options: EffectiveSchemaOptions,
): MergedResults => {
  const mode = options.mode ?? EFFECTIVE_SCHEMA_MODE_RUNTIME;
  const record =
    memo === undefined
      ? getHostDerived<'effectiveSchemaMemo', EffectiveSchemaCacheEntry[]>(node)
      : undefined;
  const entries = memo?.get(node) ?? record?.effectiveSchemaMemo;
  const found = entries?.find(
    (entry) => entry.mode === mode && entry.isAtomic === options.isAtomic,
  );
  if (found) return found.results;
  const { inputs = { count: 0 } } = options;
  const results: MergedResults = {
    byInput: createInputMemo(ANSWERS_LIMIT, inputs),
    byOutline: createInputMemo(ANSWERS_LIMIT, inputs),
    presentations: createInputMemo(ANSWERS_LIMIT, inputs),
  };
  const partition = { mode, isAtomic: options.isAtomic, results };
  const partitions = entries ?? [partition];
  entries?.push(partition);
  if (memo) memo.set(node, partitions);
  else if (record) record.effectiveSchemaMemo = partitions;
  return results;
};
