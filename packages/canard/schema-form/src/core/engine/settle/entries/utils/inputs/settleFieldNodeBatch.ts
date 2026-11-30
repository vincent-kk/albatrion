import { isArray } from '@winglet/common-utils/filter';
import type { FieldNodeRecord } from '../../../../record';
import { FieldNodeWriteKind, WriteOption } from '../../../../types/value';
import type { StorageTarget } from '../../../../utils/paths/resolveStorageTargets';
import type { WriteRange } from '../../../types/writeRange';
import { composeBatchValue } from '../../../utils/input/composeBatchValue';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { prepareComposedWrites } from './prepareComposedWrites';
import { readRecordWriteTarget } from './readRecordWriteTarget';
import { runRecordOperation } from '../../../publish';
import { operation } from '../../../operation';
import { settleFieldNodeMount } from './settleFieldNodeMount';

/**
 * Apply the caller layer already composed by the batch boundary.
 * @param node - Single target or root that owns the combined layer
 * @param value - Caller input after applying the batch's marks
 * @param kind - Kind used for public transport
 * @param option - Combined flags for this composition
 * @param source - Original binding origin when unanimous
 * @param coverage - Physical and logical decisions recorded while composing
 * @param virtualTargets - Members admitted when a single virtual input was marked
 * @param markRanges - Per-mark range sink during a reset barrier
 */
export function settleFieldNodeBatch<Self extends FieldNodeRecord<Self>>(
  node: Self,
  value: unknown,
  kind: FieldNodeWriteKind,
  option: WriteOption,
  source?: FieldNodeWriteKind,
  coverage?: readonly WriteRange[],
  virtualTargets?: readonly StorageTarget<Self>[],
  markRanges?: WriteRange[][],
): void {
  if (kind === FieldNodeWriteKind.Load && node === node.rootNode) {
    settleFieldNodeMount(node, value, option);
    return;
  }
  let ranges = coverage;
  const members = virtualTargets?.map(({ path, index }) =>
    callerWrite(
      readRecordWriteTarget(path),
      isArray(value) ? value[index] : undefined,
      option,
    ),
  );
  if (markRanges || virtualTargets) {
    const direct: WriteRange[] = [];
    composeBatchValue(
      node.rootNode,
      [
        {
          node,
          value,
          option,
          source:
            source === FieldNodeWriteKind.Input ||
            source === FieldNodeWriteKind.Automatic
              ? source
              : undefined,
          virtualTargets,
        },
      ],
      undefined,
      direct,
      undefined,
      'direct',
    );
    markRanges?.push(direct);
    if (virtualTargets) ranges = direct;
  }
  runRecordOperation(
    node,
    {
      kind: 'write',
      write: callerWrite(readRecordWriteTarget(node.path), value, option),
      composed:
        members ?? (coverage && prepareComposedWrites(value, coverage, option)),
    },
    source ?? kind,
    operation,
    ranges,
  );
}
