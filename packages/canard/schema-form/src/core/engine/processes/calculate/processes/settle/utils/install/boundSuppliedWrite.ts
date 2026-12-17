import {
  OPERATION_REPORT_RECURSIVE_SHAPE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  REPORT_SOURCE_RECURSIVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { State } from '../../../../structures/state/types/state';
import { formatReactionPath } from '../../../../structures/state/utils/address/formatReactionPath';
import { readTypedPath } from '../../../../structures/state/utils/address/readTypedPath';
import { markReportSource } from '../reports/markReportSource';
import { boundRecursiveInput } from './boundRecursiveInput';

/**
 * Retain the admitted portion and record one diagnostic for the supplying operation (MODEL 529).
 * @param state - The active operation, which receives its first truncation report.
 * @param id - The target whose declaration governs the written data.
 * @param value - Private supplied data.
 * @param origin - The source field and declaration of a reaction, when applicable.
 * @returns The admitted portion.
 */
export function boundSuppliedWrite(state: State, id: number, value: unknown, origin?: { sourcePath: string; schemaPath: string }): unknown {
  const part = boundRecursiveInput(state.template[id], state.local[id], state.depth[id], value);
  if (part.refused !== undefined && !state.recursiveInputRefusal) {
    state.recursiveInputRefusal = { kind: OPERATION_REPORT_RECURSIVE_SHAPE, path: formatReactionPath([...readTypedPath(state, id), ...part.refused]), ...origin };
    markReportSource(state, REPORT_SOURCE_RECURSIVE);
  }
  return part.value;
}
