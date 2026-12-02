import { isArray } from '@winglet/common-utils/filter';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { ArrayOperation } from '../../../../record';
import type { WriteOption } from '../../../../types/value';
import type { FieldPath } from '../../../types/address';
import type { PreparedOperation } from '../../../types/preparedOperation';
import type { SettlementState } from '../../../types/settlementState';
import type { SourceEditor } from '../../../types/sourceInstall';
import type { WriteTarget } from '../../../types/write';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';
import { withOwnSource } from '../../../utils/sources/withOwnSource';
import { callerWrite } from '../../../utils/writes/callerWrite';
import {
  CYCLIC_INPUT,
  copyCallerInput,
} from '../../../utils/writes/copyCallerInput';
import { resolveWritePath } from '../writes/resolveWritePath';
import { applyListEdit } from './applyListEdit';
import { readArrayItemValue } from './readArrayItemValue';

/**
 * Copy an array verb's value once against the item candidates of the position that receives it.
 * @param request - Caller verb; one without a value is returned as given
 * @param state - Mounted form whose resolved item strategy is read
 * @param path - Absolute array address
 * @param length - Current extent, the position a push enters
 * @returns The verb with its value copied; a position outside `0..length` has no candidates to copy against
 */
const copyArrayPayload = (
  request: Readonly<ArrayOperation>,
  state: SettlementState,
  path: FieldPath,
  length: number,
): Readonly<ArrayOperation> => {
  if (!('value' in request)) return request;
  const index = request.kind === 'push' ? length : request.index;
  const isPosition = Number.isInteger(index) && index >= 0 && index <= length;
  const value = isPosition
    ? copyCallerInput(
        request.value,
        state.blueprint.root,
        [...path, index],
        state,
      )
    : copyCallerInput(request.value);
  return { ...request, value };
};

/**
 * Normalize an array verb against the current extent.
 * @param state - Committed form and its raw installation
 * @param target - Array address or retained lifetime
 * @param sources - Caller checkpoint version that will own structural changes
 * @param request - Caller verb to plan; its value is read once into a copy before any inspection
 * @param option - Mode flags retained for this settlement
 * @returns Caller writes and the synchronous array result
 */
export function planArrayWrites(
  state: SettlementState,
  target: WriteTarget,
  sources: SourceEditor,
  request: Readonly<ArrayOperation>,
  option: WriteOption,
): Pick<
  PreparedOperation,
  | 'writes'
  | 'arrayResult'
  | 'updatedPosition'
  | 'hasCallerSourceEdits'
  | 'installedValue'
  | 'writtenPaths'
  | 'originalLayout'
  | 'refusedValuePath'
> {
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
  const { source, layouts } = binding;
  const field =
    source.instance === undefined
      ? undefined
      : baseline.fields.get(source.instance);
  const template =
    field?.arrayTemplate === undefined
      ? binding.template
      : state.blueprint.nodes[field.arrayTemplate];
  const previous = read(source.path);
  const strategy = readSlotStrategy(source, baseline, layouts);
  if (strategy === 'terminal' && field && !field.canEditArray)
    return { writes: [] };
  const own = isArray(source.value) ? source.value : previous;
  const length = Math.max(
    source.array?.length ?? (isArray(own) ? own.length : 0),
    source.retainedItemCount ?? 0,
  );
  const operation = copyArrayPayload(request, state, source.path, length);
  if ('value' in operation && operation.value === CYCLIC_INPUT) {
    const index = operation.kind === 'push' ? length : operation.index;
    const isUpdate = operation.kind === 'update';
    const refusedValuePath =
      Number.isInteger(index) &&
      index >= 0 &&
      index < length + Number(!isUpdate)
        ? joinPointer([...source.path, index].map(String))
        : undefined;
    return {
      writes: [],
      refusedValuePath,
      ...(!isUpdate && { arrayResult: length }),
      ...(isUpdate &&
        refusedValuePath !== undefined && {
          updatedPosition: { layouts, host: source, index },
        }),
    };
  }
  if (operation.kind !== 'update' && strategy === 'branch')
    return applyListEdit(
      state,
      sources,
      { ...binding, template },
      operation,
      option,
    );
  const value = Array.from({ length }, (_, index) =>
    isArray(own) ? own[index] : undefined,
  );
  if (operation.kind === 'update') {
    if (
      !Number.isInteger(operation.index) ||
      operation.index >= length ||
      operation.index < 0
    )
      return { writes: [] };
    const updatedPosition = { layouts, host: source, index: operation.index };
    if (!isModelValue(operation.value)) return { writes: [], updatedPosition };
    const path = [...source.path, operation.index];
    if (strategy === 'branch') {
      if (readStorageEntries(layouts, operation.index).length > 0)
        return {
          writes: [callerWrite({ path }, operation.value, option)],
          updatedPosition,
        };
      const { array } = source;
      if (sameModelValue(read(path), operation.value))
        return { writes: [], updatedPosition };
      const rawExtras = (array?.rawExtras ?? []).filter(
        ({ index }) => index !== operation.index,
      );
      rawExtras.push({ index: operation.index, value: operation.value });
      rawExtras.sort((left, right) => left.index - right.index);
      sources.set(
        source.slot,
        withOwnSource(source, {
          storage: 'split',
          rawContainer: 'array',
          value: undefined,
          array: { length, rawExtras },
        }),
      );
      return {
        writes: [],
        hasCallerSourceEdits: true,
        updatedPosition,
        writtenPaths: [
          joinPointer(source.path.map(String)),
          joinPointer(path.map(String)),
        ],
      };
    }
    value[operation.index] = operation.value;
    return { writes: [callerWrite(target, value, option)], updatedPosition };
  }
  if (operation.kind === 'clear') {
    if (length === 0) return { writes: [] };
    value.length = 0;
  } else if (operation.kind === 'push' || operation.kind === 'insert') {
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
    value.splice(index, 1);
    return {
      writes: [callerWrite(target, value, option)],
      arrayResult: readArrayItemValue(state, layouts, source, index),
    };
  }
  return { writes: [callerWrite(target, value, option)] };
}
