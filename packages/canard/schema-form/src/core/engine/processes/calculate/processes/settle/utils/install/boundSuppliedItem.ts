import {
  OPERATION_REPORT_RECURSIVE_SHAPE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  REPORT_SOURCE_RECURSIVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { markReportSource } from '../reports/markReportSource';
import { SUPPLIED_RECURSIVE_DEPTH } from '../../constants/suppliedRecursiveDepth';
import type { State } from '../../../../structures/state/types/state';
import { formatReactionPath } from '../../../../structures/state/utils/address/formatReactionPath';
import { readTypedPath } from '../../../../structures/state/utils/address/readTypedPath';
import { readItemTemplate } from '../instances/readItemTemplate';
import { boundRecursiveInput } from './boundRecursiveInput';

/**
 * Retain the declared portion of a caller's array insertion (MODEL 529).
 * @param state - The new operation, which records its first truncated path.
 * @param array - The owning array occurrence.
 * @param index - The inserted position.
 * @param value - The caller's copied item.
 * @returns Whether the position exists, plus its admitted source when it does.
 */
export function boundSuppliedItem(state: State, array: number, index: number, value: unknown): { admits: boolean; value: unknown } {
  if (!state.graph.hasRecursiveLayout) return { admits: true, value };
  const depth = state.depth[array] + 1;
  const admits = depth <= SUPPLIED_RECURSIVE_DEPTH;
  const part = admits ? boundRecursiveInput(readItemTemplate(state, array, index), 0, depth, value) : { value: undefined, refused: [] };
  if (part.refused !== undefined) {
    state.recursiveInputRefusal = { kind: OPERATION_REPORT_RECURSIVE_SHAPE, path: formatReactionPath([...readTypedPath(state, array), index, ...part.refused]) };
    markReportSource(state, REPORT_SOURCE_RECURSIVE);
  }
  return { admits, value: part.value };
}
