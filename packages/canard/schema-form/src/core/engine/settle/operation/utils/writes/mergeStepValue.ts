import { isPlainObject } from '@winglet/common-utils/filter';

import type { ModelValue } from '../../../types/modelData';
import type { WriteStep } from '../../../types/writeStep';
import { findTemplate } from '../../../utils/sources/findTemplate';
import { readSourceAt } from '../../../utils/sources/readSourceAt';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';
import { readWriteStrategy } from '../../../utils/sources/readWriteStrategy';
import { mergeObjectValue } from '../../../utils/writes/mergeObjectValue';
import { readWorkingValue } from './readWorkingValue';
import type { ResolvedWritePath } from './resolveWritePath';

/**
 * Evaluate a merge and capture the complete terminal payloads for installation.
 * @param step - Fixed solution with earlier writes of this step overlaid
 * @param target - Current key's binding
 * @param previous - Working value carried down from the parent for branch and data keys
 * @param patch - Value or named keys to overlay
 * @param mergedTerminals - Payloads already evaluated by aligned terminal slot
 * @returns The proposed value used by equality and later same-step writes
 */
export function mergeStepValue(
  step: WriteStep,
  target: ResolvedWritePath[number],
  previous: ModelValue,
  patch: ModelValue,
  mergedTerminals: Map<string, Readonly<Record<string, ModelValue>>>,
): ModelValue {
  if (!isPlainObject<Readonly<Record<string, ModelValue>>>(patch)) return patch;
  const { source, template, layouts } = target;
  const { baseline, blueprint, sources } = step;
  if (
    readWriteStrategy(
      template,
      source,
      baseline,
      blueprint.useSelectedStrategy,
    ) === 'terminal'
  ) {
    const base = readWorkingValue(step, source.path, target);
    const merged = mergeObjectValue(base, patch);
    mergedTerminals.set(source.slot, merged);
    return merged;
  }
  return mergeObjectValue(previous, patch, layouts, (base, value, key) => {
    if (!isPlainObject<Readonly<Record<string, ModelValue>>>(value))
      return value;
    const entries = readStorageEntries(layouts, key);
    const path = [...source.path, key];
    const child = findTemplate(
      template,
      path,
      source.slot,
      sources,
      baseline,
      entries,
    );
    if (!child || child.kind === 'virtual')
      return mergeObjectValue(base, value);
    return mergeStepValue(
      step,
      {
        template: child,
        source: readSourceAt(sources, child, path, source),
        layouts: entries.map(({ node }) => node),
      },
      base,
      value,
      mergedTerminals,
    );
  });
}
