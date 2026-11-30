import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { findTemplate } from '../../../utils/sources/findTemplate';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { readSourceAt } from '../../../utils/sources/readSourceAt';

/**
 * Read the value an array verb returns for one position of its host, the one definition pop, remove and update share.
 * @param state - Committed sources and baseline to read: before the removal for pop and remove, after the commit for update
 * @param template - Template of the array host
 * @param host - Array host source as installed in `state`
 * @param index - Position inside the host's extent
 * @returns The published reading of a live item; for an item that is not live, the complete retained source of the
 * position with its children's sources reassembled, else its published placeholder; for an untemplated position, its
 * published or raw extra value
 */
export function readArrayItemValue(
  state: Pick<SettlementState, 'sources' | 'baseline'>,
  template: BlueprintNode,
  host: FieldSource,
  index: number,
): ModelValue {
  const { sources, baseline } = state;
  const path = [...host.path, index];
  const item = findTemplate(template, path, host.slot, sources, baseline);
  if (item) {
    const child = readSourceAt(sources, item, path, host);
    const retained =
      child.instance !== undefined && baseline.fields.has(child.instance)
        ? undefined
        : readInstalledSource(sources, baseline, item, child);
    if (retained !== undefined) return retained;
  }
  const published = readPathValue(baseline.output, host.path);
  if (isArray(published)) return published[index];
  return host.array?.rawExtras.find((extra) => extra.index === index)?.value;
}
