import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';

/**
 * Install the empty source of an existing leaf array position at write time.
 * @param context - Current storage and the last complete solution
 * @param template - Terminal layout selected for the write
 * @param source - Target binding at its current address
 * @param value - Caller or reaction value, including an explicit clear
 * @param host - Template owning the item position, when available
 * @returns The installed empty leaf marker or the unchanged scalar source
 */
export function readTerminalSourceValue(
  context: SourceInstall,
  template: BlueprintNode,
  source: FieldSource,
  value: ModelValue,
  host?: BlueprintNode,
): ModelValue {
  if (
    value !== undefined ||
    context.isDeparture ||
    context.resetsScope ||
    context.mode === 'fill' ||
    template.isNullable ||
    (template.kind !== 'number' &&
      template.kind !== 'string' &&
      template.kind !== 'boolean') ||
    source.instance === undefined ||
    !context.baseline.fields.has(source.instance)
  )
    return value;

  const index = source.path.at(-1);
  const parent = source.parentSlot === undefined
    ? undefined
    : context.sources.get(source.parentSlot);
  return host &&
    typeof index === 'number' &&
    index < (parent?.array?.length ?? 0) &&
    getItemEntries(host, index).length === 1
    ? null
    : value;
}
