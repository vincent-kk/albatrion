import { isArray } from '@winglet/common-utils/filter';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { ArrayOperation } from '../../../../record';
import type { ModelValue } from '../../../types/modelData';
import type { PreparedOperation } from '../../../types/preparedOperation';
import type { SettlementState } from '../../../types/settlementState';
import type { SourceEditor } from '../../../types/sourceInstall';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readPositionBinding } from '../../../utils/sources/readPositionBinding';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';
import { splitSource } from '../../../utils/sources/splitSource';
import { callerWrite } from '../../../utils/writes/callerWrite';
import type { ResolvedWritePath } from '../writes/resolveWritePath';
import { writePath } from '../writes/writePath';
import type { ArraySourceMove } from './moveArraySources';
import { moveArraySources } from './moveArraySources';
import { readArrayItemValue } from './readArrayItemValue';

/**
 * Stage an array edit, keeping lifetimes only at destinations that admit their templates.
 * @param state - Prior caller-visible state and aligned snapshot
 * @param sources - Source edits in the caller checkpoint
 * @param binding - Array host with an admitted branch template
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
  | 'hasCallerSourceEdits'
  | 'installedValue'
  | 'writtenPaths'
> {
  const { layouts, source } = binding;
  const { path } = source;
  const length = source.array?.length ?? 0;
  const snapshot = readPathValue(state.loadSnapshot, path);
  const aligned: ModelValue[] = Array.from({ length }, (_, index) =>
    isArray(snapshot) ? snapshot[index] : undefined,
  );
  const positions = Array.from({ length }, (_, index) => index);
  const writes: PreparedOperation['writes'][number][] = [];
  const noChange = { writes, loadSnapshot: state.loadSnapshot };
  if (
    (operation.kind === 'clear' ||
      operation.kind === 'pop' ||
      operation.kind === 'remove') &&
    (source.value === null || length === 0)
  )
    return noChange;
  const extras = new Map(
    source.array?.rawExtras.map(({ index, value }) => [index, value]),
  );
  let arrayResult: unknown;
  let inserted: ModelValue;
  if (operation.kind === 'clear') {
    positions.length = 0;
    aligned.length = 0;
  } else if (operation.kind === 'push' || operation.kind === 'insert') {
    const index = operation.kind === 'push' ? length : operation.index;
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index > length ||
      !isModelValue(operation.value)
    )
      return { ...noChange, arrayResult: length };
    inserted = operation.value;
    positions.splice(index, 0, -1);
    aligned.splice(index, 0, inserted);
    arrayResult = positions.length;
  } else {
    const index = operation.kind === 'pop' ? length - 1 : operation.index;
    if (!Number.isInteger(index) || index < 0 || index >= length)
      return noChange;
    positions.splice(index, 1);
    aligned.splice(index, 1);
    arrayResult = readArrayItemValue(state, layouts, source, index);
  }
  const mapping = new Map<number, ArraySourceMove>();
  const rawExtras: { index: number; value: ModelValue }[] = [];
  for (const [index, old] of positions.entries()) {
    const previous =
      old < 0
        ? undefined
        : readPositionBinding(state.sources, layouts, source, old);
    const target = [...path, index];
    const destinations = readStorageEntries(layouts, index);
    if (previous && destinations.length > 0) {
      const templates = new Set(destinations.map(({ node }) => node.id));
      if (templates.has(previous.entry.node.id)) {
        mapping.set(old, { index, templates });
        continue;
      }
    }
    const value =
      old < 0
        ? inserted
        : previous
          ? readInstalledSource(
              state.sources,
              previous.entry.node,
              previous.source,
              readStorageEntries(layouts, old).map(({ node }) => node),
            )
          : extras.get(old);
    if (destinations.length > 0)
      writes.push(callerWrite({ path: target }, value, option));
    else rawExtras.push({ index, value });
  }
  moveArraySources(sources, source, mapping);
  const writesArray = operation.kind !== 'remove' && operation.kind !== 'pop';
  sources.set(source.slot, {
    ...splitSource(source),
    ...(writesArray && { value: undefined, rawContainer: 'array' }),
    array: { length: positions.length, rawExtras },
  });
  return {
    writes,
    arrayResult,
    hasCallerSourceEdits: true,
    writtenPaths: [joinPointer(path.map(String))],
    installedValue: writes.length > 0,
    loadSnapshot: writePath(state.loadSnapshot, path, aligned),
  };
}
