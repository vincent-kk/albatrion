import { map as mapArray } from '@winglet/common-utils/array';

import { COLON_DELIMITER } from '@/schema-form/constants/textDelimiters';
import {
  EFFECTIVE_SCHEMA_MODE_RUNTIME,
} from '@/schema-form/core/constants/effectiveSchemaMode';
import {
  KEY_JOIN_SEPARATOR,
} from '@/schema-form/core/engine/foundations/constants/cacheKey';

import { getHostDerived } from '../../../../../foundations/utils/cache/derivedRecords';
import { keepMemo } from '../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../foundations/utils/cache/readMemo';
import type {
  BlueprintNode,
  EffectiveSchema,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import type {
  EffectiveSchemaMemo,
  EffectiveSchemaOptions,
} from '../../types/options';
import { ensureEffectiveSchemaCache } from '../finalize/ensureEffectiveSchemaCache';
import { mergeSchemaContributions } from './mergeSchemaContributions';
import { shareResult } from './shareResult';
import { selectEffectiveDeclarations } from './selectEffectiveDeclarations';

/** Shared options for a merge with the runtime policy and no predicate or collector. */
const DEFAULT_MERGE_OPTIONS: EffectiveSchemaOptions = {};

/**
 * Derive immutable rendering hints from selected declarations without evaluating gates.
 * @param node - Analyzed node retaining every source declaration for later settlement.
 * @param activeDeclarationIds - IDs of active gated contributions; ungated ones always apply.
 * @param options - Static error policy and renderer atomic-value predicate.
 * @param memo - Optional caller-owned memo; omission uses the blueprint node's cache.
 * @param selectedDeclarations - Ordered facet suppliers from the solved field, if available.
 * @param settings - The same ones in the order in which their settings replace each other, where the field tells it.
 * @param written - The same declarations as they are written, each at its last open way.
 * @returns Shared result record for this active set; runtime const/enum conflicts remain schema
 * data and a type conflict is exposed as `hasTypeConflict`.
 * @throws Static intersection failures with their contributing authored location.
 */
export const mergeEffectiveSchema = (
  node: BlueprintNode,
  activeDeclarationIds: readonly number[],
  options: EffectiveSchemaOptions = DEFAULT_MERGE_OPTIONS,
  memo?: EffectiveSchemaMemo,
  selectedDeclarations?: readonly PropertyDeclaration[],
  settings?: readonly PropertyDeclaration[],
  written?: readonly PropertyDeclaration[],
): EffectiveSchema => {
  const defaultNoActive =
    activeDeclarationIds.length === 0 &&
    (options.mode === undefined || options.mode === EFFECTIVE_SCHEMA_MODE_RUNTIME) &&
    options.isAtomic === undefined &&
    options.collect === undefined &&
    memo === undefined &&
    selectedDeclarations === undefined;
  if (defaultNoActive) {
    const cached = getHostDerived<'defaultEffectiveSchema', EffectiveSchema>(
      node,
    ).defaultEffectiveSchema;
    if (cached !== undefined) return cached;
  }
  const declarations =
    selectedDeclarations ??
    selectEffectiveDeclarations(node, activeDeclarationIds);
  const results = ensureEffectiveSchemaCache(memo, node, options);
  const key =
    selectedDeclarations === undefined
      ? mapArray(declarations, ({ id }) => id).join(KEY_JOIN_SEPARATOR)
      : 'selected:' +
        mapArray(declarations, ({ id, ownTypes }) =>
          ownTypes === undefined
            ? String(id)
            : id + COLON_DELIMITER + ownTypes.join('|'),
        ).join(KEY_JOIN_SEPARATOR) +
        (settings
          ? ' settings:' +
            mapArray(settings, ({ id }) => id).join(KEY_JOIN_SEPARATOR)
          : '') +
        (written
          ? ' written:' +
            mapArray(written, ({ id }) => id).join(KEY_JOIN_SEPARATOR)
          : '');
  const cached = readMemo(results.byInput, key);
  if (cached !== undefined) return cached;
  if (
    memo === undefined &&
    options.collect === undefined &&
    options.isAtomic === undefined &&
    (options.mode === undefined || options.mode === EFFECTIVE_SCHEMA_MODE_RUNTIME) &&
    selectedDeclarations === undefined &&
    node.declarations.length === 1 &&
    node.declarations[0].gates.length === 0
  ) {
    const normalized = getHostDerived<
      'defaultEffectiveSchema',
      EffectiveSchema
    >(node).defaultEffectiveSchema;
    if (normalized !== undefined) {
      keepMemo(results.byInput, key, normalized);
      return normalized;
    }
  }
  const merged = mergeSchemaContributions(
    node,
    declarations,
    options,
    selectedDeclarations === undefined,
    results.presentations,
    settings,
    written,
  );
  const effective = shareResult(
    results,
    merged,
    selectedDeclarations !== undefined,
  );
  keepMemo(results.byInput, key, effective);
  if (defaultNoActive)
    getHostDerived<'defaultEffectiveSchema', EffectiveSchema>(
      node,
    ).defaultEffectiveSchema = effective;
  return effective;
};
