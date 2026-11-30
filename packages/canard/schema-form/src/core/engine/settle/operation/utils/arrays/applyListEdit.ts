import { isArray } from '@winglet/common-utils/filter';

import { getItemEntries } from '../../../../blueprint';
import type { ArrayOperation } from '../../../../record';
import type { ModelValue } from '../../../types/modelData';
import type { PreparedOperation } from '../../../types/preparedOperation';
import type { SettlementState } from '../../../types/settlementState';
import type { SourceEditor } from '../../../types/sourceInstall';
import { callerWrite } from '../../../utils/writes/callerWrite';
import { findTemplate } from '../../../utils/sources/findTemplate';
import { isModelValue } from '../../../utils/readings/isModelValue';
import type { ArraySourceMove } from './moveArraySources';
import { moveArraySources } from './moveArraySources';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { readSourceAt } from '../../../utils/sources/readSourceAt';
import type { ResolvedWritePath } from '../writes/resolveWritePath';
import { splitSource } from '../../../utils/sources/splitSource';
import { writePath } from '../writes/writePath';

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
> {
  const { template, source } = binding;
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
  const previous = readPathValue(state.baseline.output, path);
  const readTemplate = (index: number) =>
    findTemplate(
      template,
      [...path, index],
      source.slot,
      state.sources,
      state.baseline,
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
    arrayResult = readRemovedValue(state, source, readTemplate(index), index);
    if (arrayResult === undefined)
      arrayResult = isArray(previous) ? previous[index] : extras.get(index);
  }
  const mapping = new Map<number, ArraySourceMove>();
  const rawExtras: { index: number; value: ModelValue }[] = [];
  for (const [index, old] of positions.entries()) {
    const oldTemplate = old < 0 ? undefined : readTemplate(old);
    const target = [...path, index];
    const destination = readTemplate(index);
    if (old >= 0 && oldTemplate && destination) {
      const templates = new Set(
        getItemEntries(template, index).map(({ node }) => node.id),
      );
      if (templates.has(oldTemplate.id)) {
        mapping.set(old, { index, templates });
        continue;
      }
    }
    const value =
      old < 0
        ? inserted
        : oldTemplate
          ? readInstalledSource(
              state.sources,
              state.baseline,
              oldTemplate,
              readSourceAt(state.sources, oldTemplate, [...path, old], source),
            )
          : extras.get(old);
    if (destination) writes.push(callerWrite({ path: target }, value, option));
    else rawExtras.push({ index, value });
  }
  moveArraySources(sources, source, mapping);
  sources.set(source.slot, {
    ...splitSource(source),
    value: undefined,
    rawContainer: 'array',
    array: { length: positions.length, rawExtras },
  });
  return {
    writes,
    arrayResult,
    hasCallerSourceEdits: true,
    installedValue: writes.length > 0,
    loadSnapshot: writePath(state.loadSnapshot, path, aligned),
  };
}

/**
 * Read the value a removal returns for a position whose item is not live.
 * @param state - Committed form whose baseline decides liveness
 * @param host - Array host source owning the position
 * @param item - Template admitting the position, absent for an untemplated extra
 * @param index - Removed position
 * @returns The retained source of an item outside the published tree, otherwise undefined
 */
function readRemovedValue(
  state: SettlementState,
  host: ResolvedWritePath[number]['source'],
  item: ReturnType<typeof findTemplate>,
  index: number,
): ModelValue {
  if (!item) return undefined;
  const child = readSourceAt(state.sources, item, [...host.path, index], host);
  if (child.instance !== undefined && state.baseline.fields.has(child.instance))
    return undefined;
  return readInstalledSource(state.sources, state.baseline, item, child);
}
