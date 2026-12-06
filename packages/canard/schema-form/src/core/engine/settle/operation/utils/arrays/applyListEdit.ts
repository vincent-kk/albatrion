import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { ArrayOperation } from '../../../../record';
import type { ModelValue } from '../../../types/modelData';
import type { PreparedOperation } from '../../../types/preparedOperation';
import type { SettlementState } from '../../../types/settlementState';
import type { SourceEditor } from '../../../types/sourceInstall';
import { readFixedPrefixLength } from '../../../utils/sources/readFixedPrefixLength';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readPositionBinding } from '../../../utils/sources/readPositionBinding';
import { readStorageEntries } from '../../../utils/sources/readStorageEntries';
import { withOwnSource } from '../../../utils/sources/withOwnSource';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { remapArrayOrigins } from '../load/remapArrayOrigins';
import type { ResolvedWritePath } from '../writes/resolveWritePath';
import type { ArraySourceMove } from './moveArraySources';
import { moveArraySources } from './moveArraySources';
import { readArrayItemValue } from './readArrayItemValue';

/**
 * Stage an array edit, keeping untouched fixed places and moving members to compatible templates.
 * @param state - Prior caller-visible state, load data and positional alignment
 * @param sources - Source edits in the caller checkpoint
 * @param binding - Array host with an admitted branch template
 * @param operation - Valid structural verb request
 * @param option - Effective write flags
 * @returns Remaining raw inputs, synchronous result, and updated original alignment
 */
export function applyListEdit(
  state: SettlementState,
  sources: SourceEditor,
  binding: ResolvedWritePath[number],
  operation: Exclude<Readonly<ArrayOperation<ModelValue>>, { kind: 'update' }>,
  option: PreparedOperation['option'],
): Pick<
  PreparedOperation,
  | 'writes'
  | 'arrayResult'
  | 'originalLayout'
  | 'hasCallerSourceEdits'
  | 'installedValue'
  | 'writtenPaths'
> {
  const { layouts, source } = binding;
  const { path } = source;
  const length = Math.max(
    source.array?.length ?? 0,
    source.retainedItemCount ?? 0,
  );
  const positions = Array.from({ length }, (_, index) => index);
  const writes: PreparedOperation['writes'][number][] = [];
  const noChange = { writes };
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
  // The first position whose item changed; every later position shifts (rule F1 names them all).
  let changedFrom = 0;
  if (operation.kind === 'clear') {
    positions.length = 0;
  } else if (operation.kind === 'push' || operation.kind === 'insert') {
    const index = operation.kind === 'push' ? length : operation.index;
    if (!Number.isInteger(index) || index < 0 || index > length)
      return { ...noChange, arrayResult: length };
    inserted = operation.value;
    changedFrom = index;
    positions.splice(index, 0, -1);
    arrayResult = positions.length;
  } else {
    const index = operation.kind === 'pop' ? length - 1 : operation.index;
    if (!Number.isInteger(index) || index < 0 || index >= length)
      return noChange;
    changedFrom = index;
    positions.splice(index, 1);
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
  moveArraySources(
    sources,
    source,
    mapping,
    readFixedPrefixLength(layouts),
    Math.max(length, positions.length),
  );
  sources.set(
    source.slot,
    withOwnSource(
      source,
      {
        storage: 'split',
        rawContainer: 'array',
        value: undefined,
        array: { length: positions.length, rawExtras },
      },
      positions.length,
    ),
    operation.kind === 'clear'
      ? 'whole'
      : Array.from({ length: Math.max(length, positions.length) - changedFrom }, (_, offset) => changedFrom + offset),
  );
  return {
    writes,
    arrayResult,
    hasCallerSourceEdits: true,
    writtenPaths: [joinPointer(path.map(String))],
    installedValue: writes.length > 0,
    originalLayout: remapArrayOrigins(
      state.loadSnapshot,
      state.originalLayout,
      path,
      positions,
      inserted,
    ),
  };
}
