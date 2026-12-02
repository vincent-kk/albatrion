import { isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';
import type { SourceMerge } from '../../../types/sourceMerge';
import type { WriteStep } from '../../../types/writeStep';
import { findTemplate } from '../../../utils/sources/findTemplate';
import { groupNamedStorageEntries } from '../../../utils/sources/groupNamedStorageEntries';
import { readInstallLayouts } from '../../../utils/sources/readInstallLayouts';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { readSourceAt } from '../../../utils/sources/readSourceAt';
import { mergeObjectValue } from '../../../utils/writes/mergeObjectValue';
import { setMergedKey } from '../../../utils/writes/setMergedKey';
import { mergeDataValue } from './mergeStepValue/mergeDataValue';
import { readWorkingValue } from './readWorkingValue';
import type { ResolvedWritePath } from './resolveWritePath';

/**
 * Evaluate a merge's working value and the exact source effects in one pass over its patch.
 * @param step - Fixed solution with earlier writes of this step overlaid
 * @param target - The patch's current bound field and its candidate layouts
 * @param previous - Working value carried down for branch and data keys
 * @param patch - Value or named keys to overlay
 * @returns Comparison value and a plan that can be installed without evaluating the patch again
 */
export function mergeStepValue(
  step: WriteStep,
  target: ResolvedWritePath[number],
  previous: ModelValue,
  patch: ModelValue,
): SourceMerge {
  const { source, template, layouts } = target;
  const { baseline, sources } = step;
  const strategy = readSlotStrategy(source, baseline, layouts);
  if (!isPlainObject<Readonly<Record<string, ModelValue>>>(patch))
    return { value: patch, strategy };
  if (strategy === 'terminal') {
    const base = readWorkingValue(step, source.path, target);
    return { value: mergeObjectValue(base, patch), strategy };
  }

  const branches = readInstallLayouts(layouts, template, strategy);
  for (const branch of branches) branch.materializeChildren?.();
  const declared = groupNamedStorageEntries(branches);
  const named = new Map<
    string,
    NonNullable<SourceMerge['object']>['children'][number]
  >();
  const retained =
    source.rawContainer === 'object' ? source.object : source.value;
  const raw = isPlainObject<Readonly<Record<string, ModelValue>>>(retained)
    ? retained
    : {};
  const stored = { ...raw };
  const value = mergeObjectValue(previous, patch, (base, update, key) => {
    const path = [...source.path, key];
    const entries = declared.get(key) ?? [];
    const child = findTemplate(
      template,
      path,
      source.slot,
      sources,
      baseline,
      entries,
    );
    if (child?.kind === 'virtual') return mergeObjectValue(base, update);
    if (child) {
      const bound = {
        template: child,
        source: readSourceAt(sources, child, path, source),
        layouts: entries.map(({ node }) => node),
      };
      const merge = mergeStepValue(step, bound, base, update);
      named.set(key, { ...bound, merge });
      return merge.value;
    }

    const merged = mergeDataValue(base, raw[key], update);
    if (
      branches.length === 0 ||
      Object.prototype.propertyIsEnumerable.call(patch, key)
    )
      setMergedKey(stored, key, merged.stored);
    return merged.value;
  });
  const children = [...declared.keys()].flatMap((key) => {
    const effect = named.get(key);
    return effect ? [effect] : [];
  });
  return { value, strategy, object: { branches, stored, children } };
}
