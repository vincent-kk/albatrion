import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { readObjectInputKeys } from '../writes/readObjectInputKeys';
import { discardItemSubtrees } from './discardItemSubtrees';
import { findTemplate } from './findTemplate';
import { groupNamedStorageEntries } from './groupNamedStorageEntries';
import { markItemInput } from './markItemInput';
import { readContainerKind } from './readContainerKind';
import { readSourceAt } from './readSourceAt';
import { readSplitContainerLayout } from './readSplitContainerLayout';
import { readStorageEntries } from './readStorageEntries';
import { readTerminalSourceValue } from './readTerminalSourceValue';
import { splitSource } from './splitSource';

/**
 * Install one already authorized raw payload at a known binding.
 * @param context - Working store and write extent; a merge keeps the unnamed keys of objects
 * only, so an array or a non-object value it names replaces that place whole
 * @param selected - Template admitting the binding before this write
 * @param target - Slot receiving the payload
 * @param value - Raw value to install, possibly an explicit clear
 * @param host - Enclosing layout that describes the alternatives of a named target
 * @param layouts - Every authored shape that may own child slots at the target
 */
export function installRawSource(
  context: SourceInstall,
  selected: BlueprintNode,
  target: FieldSource,
  value: ModelValue,
  host?: BlueprintNode,
  layouts: readonly BlueprintNode[] = [selected],
): void {
  if (selected.kind === 'virtual') return;
  const layout = readSplitContainerLayout(selected, target.path, host, layouts);
  const isObject = isPlainObject<Readonly<Record<string, ModelValue>>>(value);
  const isArrayValue = isModelArray(value);
  const template = isObject
    ? (layout?.object ?? selected)
    : isArrayValue
      ? (layout?.array ?? selected)
      : selected;
  const branches = layouts.filter(({ strategy }) => strategy === 'branch');
  const source =
    target.template === template.id
      ? target
      : { ...target, template: template.id };
  const { sources, baseline, mode } = context;
  // A supplied null is present data even where an item reads it as empty; a fill writes only absence.
  if (mode === 'fill' && source.value === null) return;
  context.recordSourceWrite?.(source.path);
  context.recordItemWrite?.(source, selected);
  if (branches.length === 0) {
    const {
      object: _object,
      array: _array,
      rawContainer: _container,
      ...binding
    } = source;
    sources.set(source.slot, {
      ...binding,
      storage: 'whole',
      value: readTerminalSourceValue(context, template, source, value, host),
    });
    return;
  }
  const split = splitSource(source);
  const clearOmissions = mode === 'replace';
  if (isObject) {
    for (const branch of branches) branch.materializeChildren?.();
    const inputKeys = readObjectInputKeys(value, branches);
    const extras = Object.fromEntries(
      [...inputKeys].flatMap(([key, candidates]) =>
        candidates === undefined ? [[key, value[key]] as const] : [],
      ),
    );
    sources.set(source.slot, {
      ...split,
      rawContainer: 'object',
      value: undefined,
      object: clearOmissions ? extras : { ...split.object, ...extras },
      array: layout ? split.array : undefined,
    });
    if (context.isDeparture) return;
    if (!layout) discardItemSubtrees(context, branches, split, 0);
    for (const [name, entries] of groupNamedStorageEntries(branches)) {
      const path = [...source.path, name];
      const node = findTemplate(
        template,
        path,
        source.slot,
        sources,
        baseline,
        entries,
      );
      if (!node) continue;
      const child = readSourceAt(sources, node, path, source);
      const childLayouts = entries.map((entry) => entry.node);
      const wasLive =
        child.instance !== undefined && baseline.fields.has(child.instance);
      if (inputKeys.has(name))
        installRawSource(
          context,
          node,
          child,
          value[name],
          template,
          childLayouts,
        );
      else if (
        clearOmissions &&
        (wasLive ||
          context.wasSuppliedInStep?.(child) ||
          (context.resetsScope && sources.has(child.slot)))
      )
        installRawSource(
          context,
          node,
          child,
          undefined,
          template,
          childLayouts,
        );
    }
    return;
  }
  if (isArrayValue) {
    for (const branch of branches) branch.materializeChildren?.();
    const whole: SourceInstall =
      mode === 'merge' ? { ...context, mode: 'replace' } : context;
    const rawExtras: { value: ModelValue; index: number }[] = [];
    sources.set(source.slot, {
      ...split,
      value: undefined,
      rawContainer: 'array',
      object: layout ? split.object : undefined,
      array: { length: value.length, rawExtras },
    });
    const fixed = branches.reduce(
      (length, { prefixItems }) => Math.max(length, prefixItems?.length ?? 0),
      0,
    );
    const installedLength = Math.max(fixed, value.length);
    if (!context.isDeparture)
      discardItemSubtrees(context, branches, split, installedLength);
    for (let index = 0; index < installedLength; index++) {
      const path = [...source.path, index];
      const entries = readStorageEntries(branches, index);
      const item = findTemplate(
        template,
        path,
        source.slot,
        sources,
        baseline,
        entries,
      );
      if (!item) {
        if (index < value.length)
          rawExtras.push({ index, value: value[index] });
        continue;
      }
      const child = readSourceAt(sources, item, path, source);
      const childLayouts = entries.map(({ node }) => node);
      if (context.isDeparture && sources.has(child.slot)) continue;
      if (index >= value.length) {
        const wasLive =
          child.instance !== undefined && baseline.fields.has(child.instance);
        if (
          whole.mode === 'replace' &&
          (wasLive || context.resetsScope || context.wasSuppliedInStep?.(child))
        )
          installRawSource(
            whole,
            item,
            child,
            undefined,
            template,
            childLayouts,
          );
        continue;
      }
      installRawSource(
        whole,
        item,
        markItemInput(branches, child),
        value[index],
        template,
        childLayouts,
      );
    }
    return;
  }
  const kind = readContainerKind(template, source, baseline, undefined);
  sources.set(source.slot, {
    ...split,
    value,
    rawContainer: undefined,
    object: kind === 'object' ? undefined : split.object,
    array:
      kind === 'array' || !split.array
        ? undefined
        : { ...split.array, rawExtras: [] },
  });
  if (context.isDeparture) return;
  if (kind === 'array') discardItemSubtrees(context, branches, split, 0);
  if (kind !== 'object' || mode === 'fill') return;
  for (const [name, entries] of groupNamedStorageEntries(branches)) {
    const { node } = entries[0];
    const child = readSourceAt(sources, node, [...source.path, name], source);
    const wasLive =
      child.instance !== undefined && baseline.fields.has(child.instance);
    if (
      wasLive ||
      context.wasSuppliedInStep?.(child) ||
      (context.resetsScope && sources.has(child.slot))
    )
      installRawSource(
        context,
        node,
        child,
        undefined,
        template,
        entries.map((entry) => entry.node),
      );
  }
}

/**
 * Narrow immutable array values as well as ordinary arrays.
 * @param value - Model value after excluding the branch's object envelope
 * @returns Whether the value owns positioned entries
 */
function isModelArray(value: ModelValue): value is readonly ModelValue[] {
  return isArray(value);
}
