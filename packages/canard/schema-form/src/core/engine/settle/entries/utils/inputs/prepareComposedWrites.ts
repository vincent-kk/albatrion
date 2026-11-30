import { isPlainObject } from '@winglet/common-utils/filter';

import { WriteOption } from '../../../../types/value';
import type { ModelValue } from '../../../types/modelData';
import type { SettlementInput } from '../../../types/operation';
import type { WriteRange } from '../../../types/writeRange';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { readOutput } from '../../../utils/readings/readOutput';
import { readRecordWriteTarget } from './readRecordWriteTarget';

/**
 * Translate the composed caller layer into its covered physical addresses.
 * @param value - Completed caller composition before automatic writes
 * @param ranges - Physical and logical coverage recorded in caller order
 * @param option - Combined automatic-write option of the composition
 * @returns One operation's writes, independently of how the batch was composed
 */
export function prepareComposedWrites(
  value: unknown,
  ranges: readonly WriteRange[],
  option: WriteOption,
): Extract<SettlementInput, { kind: 'write' }>['composed'] {
  if (!isModelValue(value, true)) return;
  return ranges.flatMap((range) => {
    if (range.isLogical) return [];
    const target = readRecordWriteTarget(range.path);
    const proposed = readOutput(value, range.path);
    const partial =
      range.partial &&
      isPlainObject<Readonly<Record<string, ModelValue>>>(proposed);
    const input = partial
      ? Object.fromEntries(
          Object.keys(range.partial ?? {}).map((name) => [
            name,
            proposed[name],
          ]),
        )
      : proposed;
    const policy = option & ~(WriteOption.Overwrite | WriteOption.Merge);
    return [
      callerWrite(
        target,
        input,
        policy | (partial ? WriteOption.Merge : WriteOption.Overwrite),
      ),
    ];
  });
}
