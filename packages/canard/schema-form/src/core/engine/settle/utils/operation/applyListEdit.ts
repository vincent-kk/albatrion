import { isArray } from '@winglet/common-utils/filter';

import type { ArrayOperation } from '../../../record';
import type { PreparedOperation } from '../../types/preparedOperation';
import type { SettlementState } from '../../types/settlementState';
import type { SourceEditor } from '../../types/sourceInstall';
import { callerWrite } from './callerWrite';
import { isModelValue } from './isModelValue';
import { moveArraySources } from './moveArraySources';
import { readPathValue } from './readPathValue';
import type { ResolvedWritePath } from './resolveWritePath';
import { splitSource } from './splitSource';
import { writePath } from './writePath';

/**
 * Stage an edit of a templated tail, moving installed source records rather than their outputs.
 * @param state - Prior caller-visible state and aligned snapshot
 * @param sources - Source edits in the caller checkpoint
 * @param binding - Array host with a declared repeated item
 * @param operation - Valid structural verb request
 * @param option - Effective write flags
 * @returns Remaining raw inputs, synchronous result, and updated snapshot
 */
export function applyListEdit(
  state: SettlementState,
  sources: SourceEditor,
  binding: ResolvedWritePath[number],
  operation: Exclude<Readonly<ArrayOperation>, { kind: 'update' }>,
  option: PreparedOperation['option'],
): Pick<
  PreparedOperation,
  | 'writes'
  | 'arrayResult'
  | 'loadSnapshot'
  | 'hasArrayLayout'
  | 'installedValue'
> {
  const { template, source } = binding;
  const { path } = source;
  const prefix = template.prefixItems?.length ?? 0;
  const extent = source.array?.length ?? 0;
  const length = Math.max(prefix, extent);
  const snapshot = readPathValue(state.loadSnapshot, path);
  const aligned = Array.from({ length }, (_, index) =>
    isArray(snapshot) ? snapshot[index] : undefined,
  );
  const previous = readPathValue(state.baseline.output, path);
  const positions = Array.from({ length }, (_, index) => index);
  const writes: PreparedOperation['writes'][number][] = [];
  let arrayResult: unknown;
  if (operation.kind === 'clear') {
    if (length === prefix) return { writes, loadSnapshot: state.loadSnapshot };
    positions.length = prefix;
    aligned.length = prefix;
  } else if (operation.kind === 'push' || operation.kind === 'insert') {
    const index = operation.kind === 'push' ? length : operation.index;
    if (
      !Number.isInteger(index) ||
      index < prefix ||
      index > length ||
      !isModelValue(operation.value)
    )
      return { writes, loadSnapshot: state.loadSnapshot, arrayResult: length };
    positions.splice(index, 0, -1);
    aligned.splice(index, 0, operation.value);
    writes.push(
      callerWrite({ path: [...path, index] }, operation.value, option),
    );
    arrayResult = positions.length;
  } else {
    const index = operation.kind === 'pop' ? length - 1 : operation.index;
    if (!Number.isInteger(index) || index < prefix || index >= length)
      return { writes, loadSnapshot: state.loadSnapshot };
    positions.splice(index, 1);
    aligned.splice(index, 1);
    arrayResult = isArray(previous) ? previous[index] : undefined;
  }
  const mapping = new Map(positions.map((old, index) => [old, index]));
  moveArraySources(sources, source, mapping);
  sources.set(source.slot, {
    ...splitSource(source),
    value: undefined,
    rawContainer: 'array',
    array: { length: positions.length, rawExtras: [] },
  });
  return {
    writes,
    arrayResult,
    hasArrayLayout: true,
    installedValue: writes.length > 0,
    loadSnapshot: writePath(state.loadSnapshot, path, aligned),
  };
}
