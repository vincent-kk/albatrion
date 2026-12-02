import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SettlementState } from '../../../types/settlementState';
import type { FieldSource } from '../../../types/sourceState';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readPositionBinding } from '../../../utils/sources/readPositionBinding';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';
import { readWriteStrategy } from '../../../utils/sources/readWriteStrategy';

/**
 * Read the value an array verb returns for one position of its host, the one definition pop, remove and update share.
 * @param state - Committed sources and baseline to read: before the removal for pop and remove, after the commit for update
 * @param layouts - Authored layouts of the array host
 * @param host - Array host source as installed in `state`
 * @param index - Position inside the host's extent
 * @returns The published reading of a live item; for an item that is not live, the complete retained source of the
 * position with its children's sources reassembled, else its published placeholder; for an untemplated position, its
 * published or raw extra value
 */
export function readArrayItemValue(
  state: Pick<SettlementState, 'sources' | 'baseline' | 'blueprint'>,
  layouts: readonly BlueprintNode[],
  host: FieldSource,
  index: number,
): ModelValue {
  const { sources, baseline, blueprint } = state;
  const template = blueprint.nodes[host.template];
  if (
    readWriteStrategy(
      template,
      host,
      baseline,
      blueprint.useSelectedStrategy,
    ) === 'terminal'
  )
    return isArray(host.value) ? host.value[index] : undefined;
  const item = readPositionBinding(sources, layouts, host, index);
  if (item) {
    const child = item.source;
    const retained =
      child.instance !== undefined && baseline.fields.has(child.instance)
        ? undefined
        : readInstalledSource(
            sources,
            item.entry.node,
            child,
            readStorageEntries(layouts, index).map(({ node }) => node),
          );
    if (retained !== undefined) return retained;
  }
  const published = readPathValue(baseline.output, host.path);
  if (isArray(published)) return published[index];
  return host.array?.rawExtras.find((extra) => extra.index === index)?.value;
}
