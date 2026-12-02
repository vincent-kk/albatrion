import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { SourceInstall } from '../../types/sourceInstall';
import type { SourceMerge } from '../../types/sourceMerge';
import type { FieldSource } from '../../types/sourceState';
import { readObjectInputKeys } from '../writes/readObjectInputKeys';
import { discardItemSubtrees } from './discardItemSubtrees';
import { findTemplate } from './findTemplate';
import { groupNamedStorageEntries } from './groupNamedStorageEntries';
import { installTerminalSource } from './installTerminalSource';
import { readContainerKind } from './readContainerKind';
import { readInstallLayouts } from './readInstallLayouts';
import { readSlotStrategy } from './readSlotStrategy';
import { readSourceAt } from './readSourceAt';
import { readSplitContainerLayout } from './readSplitContainerLayout';
import { readStorageEntries } from './readStorageEntries';
import { splitSource } from './splitSource';

/**
 * Install one already authorized raw payload at a known binding.
 * @param context - Working store and write extent; a merge keeps the unnamed keys of objects
 * only, so an array or a non-object value it names replaces that place whole
 * @param selected - Template admitting the binding before this write
 * @param target - Slot receiving the payload
 * @param input - Raw value to install, possibly an explicit clear
 * @param host - Enclosing layout that describes the alternatives of a named target
 * @param layouts - Every authored shape that may own child slots at the target
 * @param merge - Evaluated merge and the source changes it is allowed to install
 */
export function installRawSource(
  context: SourceInstall,
  selected: BlueprintNode,
  target: FieldSource,
  input: ModelValue,
  host?: BlueprintNode,
  layouts: readonly BlueprintNode[] = [selected],
  merge?: SourceMerge,
): void {
  if (selected.kind === 'virtual') return;
  const value = merge ? merge.value : input;
  const { sources, baseline, mode, ancestor } = context;
  const previous =
    target.instance === undefined
      ? undefined
      : baseline.fields.get(target.instance);
  const strategy = ancestor
    ? 'branch'
    : (merge?.strategy ?? readSlotStrategy(target, baseline, layouts));
  const layout = ancestor
    ? undefined
    : readSplitContainerLayout(selected, target.path, host, layouts);
  const isObject = isPlainObject<Readonly<Record<string, ModelValue>>>(value);
  const isArrayValue = isModelArray(value);
  const template = isObject
    ? (layout?.object ?? selected)
    : isArrayValue
      ? (layout?.array ?? selected)
      : selected;
  const branches = ancestor
    ? EMPTY_ARRAY
    : (merge?.object?.branches ?? readInstallLayouts(layouts, selected, strategy));
  if (strategy === 'terminal') {
    context.recordSourceWrite?.(target.path);
    installTerminalSource(sources, selected, target, value, layouts);
    return;
  }
  const source =
    ancestor || target.template === template.id
      ? target
      : { ...target, template: template.id };
  context.recordSourceWrite?.(source.path);
  if (!ancestor && branches.length === 0) {
    const {
      object: _object,
      array: _array,
      rawContainer: _container,
      ...binding
    } = source;
    sources.set(source.slot, {
      ...binding,
      storage: 'whole',
      value: merge?.object?.stored ?? value,
    });
    return;
  }
  const split = splitSource(source);
  // Fill and departure preserve source by their own rules. Departure uses the previous reading.
  const replacesOwnSource =
    mode !== 'fill' && !context.isDeparture && !merge?.object;
  const retained = replacesOwnSource ? undefined : split;
  const clearOmissions = mode === 'replace';
  const terminalObject =
    previous &&
    !previous.hasChildLayout &&
    isPlainObject<Readonly<Record<string, ModelValue>>>(previous.value)
      ? previous.value
      : undefined;
  if (isObject) {
    const clearsArray =
      mode !== 'fill' &&
      ((clearOmissions && !context.isDeparture) || isArray(previous?.value));
    if (!merge?.object)
      for (const branch of branches) branch.materializeChildren?.();
    const inputKeys = ancestor || merge?.object
      ? undefined
      : readObjectInputKeys(value, branches);
    const extras =
      inputKeys &&
      Object.fromEntries(
        [...inputKeys].flatMap(([key, candidates]) => {
          if (candidates !== undefined) return [];
          const entry = value[key];
          return entry !== undefined ? [[key, entry] as const] : [];
        }),
      );
    const object =
      (ancestor ? value : merge?.object?.stored) ??
      (clearOmissions ? extras : { ...retained?.object, ...extras });
    sources.set(source.slot, {
      ...split,
      rawContainer: 'object',
      value: undefined,
      object,
      array: layout && !clearsArray ? retained?.array : undefined,
    });
    if (ancestor || context.isDeparture) return;
    if (!layout || clearsArray)
      discardItemSubtrees(context, branches, split, 0);
    if (merge?.object) {
      for (const child of merge.object.children)
        installRawSource(
          context,
          child.template,
          child.source,
          child.merge.value,
          template,
          child.layouts,
          child.merge,
        );
      return;
    }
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
      const isSupplied = inputKeys?.has(name);
      if (
        isSupplied ||
        (clearOmissions &&
          (wasLive ||
            (terminalObject && hasOwnProperty(terminalObject, name)) ||
            context.wasSuppliedInStep?.(child) ||
            (context.resetsScope && sources.has(child.slot))))
      )
        installRawSource(
          context,
          node,
          child,
          isSupplied ? value[name] : undefined,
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
    const clearsObject = isPlainObject(previous?.value) && mode !== 'fill';
    sources.set(source.slot, {
      ...split,
      value: undefined,
      rawContainer: 'array',
      object: layout && !clearsObject ? retained?.object : undefined,
      array: ancestor?.array ?? { length: value.length, rawExtras },
    });
    if (ancestor) return;
    if (clearsObject && !context.isDeparture)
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
        if (
          (child.instance !== undefined &&
            baseline.fields.has(child.instance)) ||
          (terminalObject && hasOwnProperty(terminalObject, name))
        )
          installRawSource(
            whole,
            node,
            child,
            undefined,
            template,
            entries.map(({ node }) => node),
          );
      }
    const fixed = branches.reduce(
      (length, { prefixItems }) => Math.max(length, prefixItems?.length ?? 0),
      0,
    );
    const installedLength = Math.max(fixed, value.length);
    if (!context.isDeparture)
      discardItemSubtrees(context, branches, split, value.length);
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
        child,
        value[index],
        template,
        childLayouts,
      );
    }
    return;
  }
  const kind = readContainerKind(template, source, baseline, undefined);
  const clearsArray = mode !== 'fill' && !context.isDeparture;
  sources.set(source.slot, {
    ...split,
    value,
    rawContainer: undefined,
    object: kind === 'object' ? undefined : retained?.object,
    array:
      clearsArray || kind === 'array' || !retained?.array
        ? undefined
        : { ...retained.array, rawExtras: [] },
  });
  if (context.isDeparture) return;
  if (clearsArray) discardItemSubtrees(context, branches, split, 0);
  if (kind !== 'object' || mode === 'fill') return;
  for (const [name, entries] of groupNamedStorageEntries(branches)) {
    const { node } = entries[0];
    const child = readSourceAt(sources, node, [...source.path, name], source);
    const wasLive =
      child.instance !== undefined && baseline.fields.has(child.instance);
    if (
      wasLive ||
      (terminalObject && hasOwnProperty(terminalObject, name)) ||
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
