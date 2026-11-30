import { isArray } from '@winglet/common-utils/filter';

import type { ArrayOperation } from '../../../record';
import type { WriteOption } from '../../../types/value';
import type { PreparedOperation } from '../../types/preparedOperation';
import type { SettlementState } from '../../types/settlementState';
import type { SourceEditor } from '../../types/sourceInstall';
import type { WriteTarget } from '../../types/write';
import { applyListEdit } from './applyListEdit';
import { callerWrite } from './callerWrite';
import { isModelValue } from './isModelValue';
import { readPathValue } from './readPathValue';
import { resolveWritePath } from './resolveWritePath';

/**
 * Normalize an array verb against the current extent.
 * @param state - Committed form and its raw installation
 * @param target - Array address or retained lifetime
 * @param sources - Caller checkpoint version that will own structural changes
 * @param operation - Caller verb to plan
 * @param option - Mode flags retained for this settlement
 * @returns Caller writes and the synchronous array result
 */
export function planArrayWrites(
  state: SettlementState,
  target: WriteTarget,
  sources: SourceEditor,
  operation: Readonly<ArrayOperation>,
  option: WriteOption,
): Pick<
  PreparedOperation,
  'writes' | 'arrayResult' | 'hasArrayLayout' | 'installedValue'
> &
  Partial<Pick<PreparedOperation, 'loadSnapshot'>> {
  const baseline = state.baseline;
  const read = (path: readonly (string | number)[]) =>
    readPathValue(baseline.output, path);
  const binding = resolveWritePath(
    state.blueprint,
    state.sources,
    baseline,
    read,
    target,
  )?.at(-1);
  if (!binding) return { writes: [] };
  const { source, template } = binding;
  const previous = read(source.path);
  const own = isArray(source.value) ? source.value : previous;
  const length = source.array?.length ?? (isArray(own) ? own.length : 0);
  const prefix = template.prefixItems?.length ?? 0;
  if (operation.kind !== 'update' && template.strategy === 'branch')
    return applyListEdit(state, sources, binding, operation, option);
  const value = Array.from({ length }, (_, index) =>
    isArray(own) ? own[index] : undefined,
  );
  if (operation.kind === 'update') {
    if (
      !isModelValue(operation.value) ||
      !Number.isInteger(operation.index) ||
      operation.index >= length ||
      operation.index < 0
    )
      return { writes: [] };
    const path = [...source.path, operation.index];
    if (
      template.strategy === 'branch' &&
      (operation.index < prefix || template.item)
    )
      return { writes: [callerWrite({ path }, operation.value, option)] };
    value[operation.index] = operation.value;
    return { writes: [callerWrite(target, value, option)] };
  }
  if (operation.kind === 'clear') value.length = 0;
  else if (operation.kind === 'push' || operation.kind === 'insert') {
    if (!isModelValue(operation.value))
      return { writes: [], arrayResult: length };
    const index = operation.kind === 'push' ? length : operation.index;
    if (!Number.isInteger(index) || index < 0 || index > length)
      return { writes: [], arrayResult: length };
    value.splice(index, 0, operation.value);
    return {
      writes: [callerWrite(target, value, option)],
      arrayResult: value.length,
    };
  } else {
    const index = operation.kind === 'pop' ? length - 1 : operation.index;
    if (!Number.isInteger(index) || index < 0 || index >= length)
      return { writes: [] };
    const [removed] = value.splice(index, 1);
    return {
      writes: [callerWrite(target, value, option)],
      arrayResult: removed,
    };
  }
  return { writes: [callerWrite(target, value, option)] };
}
