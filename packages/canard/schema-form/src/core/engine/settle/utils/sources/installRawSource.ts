import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { mergeObjectValue } from '../writes/mergeObjectValue';
import { readObjectInputKeys } from '../writes/readObjectInputKeys';
import { collectSourceSubtree } from './collectSourceSubtree';
import { discardItemSubtrees } from './discardItemSubtrees';
import { findTemplate } from './findTemplate';
import { groupNamedStorageEntries } from './groupNamedStorageEntries';
import { readContainerKind } from './readContainerKind';
import { readSourceAt } from './readSourceAt';
import { readSplitContainerLayout } from './readSplitContainerLayout';
import { readStorageEntries } from './readStorageEntries';
import { readWriteStrategy } from './readWriteStrategy';
import { splitSource } from './splitSource';

/**
 * Install one already authorized raw payload at a known binding.
 * @param installation - Working store and write extent; a merge keeps the unnamed keys of objects
 * only, so an array or a non-object value it names replaces that place whole
 * @param selected - Template admitting the binding before this write
 * @param target - Slot receiving the payload
 * @param input - Raw value to install, possibly an explicit clear
 * @param host - Enclosing layout that describes the alternatives of a named target
 * @param layouts - Every authored shape that may own child slots at the target
 */
export function installRawSource(
  installation: SourceInstall,
  selected: BlueprintNode,
  target: FieldSource,
  input: ModelValue,
  host?: BlueprintNode,
  layouts: readonly BlueprintNode[] = [selected],
): void {
  if (selected.kind === 'virtual') return;
  const merged =
    installation.mode === 'merge'
      ? installation.mergedTerminals?.get(target.slot)
      : undefined;
  const value = merged ?? input;
  const context: SourceInstall =
    merged === undefined ? installation : { ...installation, mode: 'replace' };
  const { sources, baseline, mode } = context;
  const previous =
    target.instance === undefined
      ? undefined
      : baseline.fields.get(target.instance);
  const strategy = readWriteStrategy(
    selected,
    target,
    baseline,
    context.useSelectedStrategy,
  );
  const layout = readSplitContainerLayout(selected, target.path, host, layouts);
  const isObject = isPlainObject<Readonly<Record<string, ModelValue>>>(value);
  const isArrayValue = isModelArray(value);
  const template = isObject
    ? (layout?.object ?? selected)
    : isArrayValue
      ? (layout?.array ?? selected)
      : selected;
  const branches = layouts.filter(
    (layout) =>
      layout.strategy === 'branch' ||
      layout.materializeChildren !== undefined ||
      layout.childEntries.length > 0 ||
      layout.item !== undefined ||
      layout.prefixItems !== undefined ||
      (strategy === 'branch' && layout.id === selected.id),
  );
  // Public mode keeps split routes for alternate declarations sharing this slot.
  if (
    strategy === 'terminal' &&
    (context.useSelectedStrategy || branches.length === 0)
  ) {
    if (target.storage === 'split')
      for (const descendant of collectSourceSubtree(
        sources,
        selected,
        target.slot,
        layouts,
      ))
        if (descendant.slot !== target.slot)
          sources.set(descendant.slot, undefined);
    const {
      object: _object,
      array: _array,
      rawContainer: _container,
      ...binding
    } = target;
    context.recordSourceWrite?.(target.path);
    sources.set(target.slot, {
      ...binding,
      storage: 'whole',
      value,
    });
    return;
  }
  const source =
    target.template === template.id
      ? target
      : { ...target, template: template.id };
  context.recordSourceWrite?.(source.path);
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
      value:
        mode === 'merge' && isObject
          ? mergeObjectValue(source.value, value, layouts)
          : value,
    });
    return;
  }
  const split = splitSource(source);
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
    for (const branch of branches) branch.materializeChildren?.();
    const inputKeys = readObjectInputKeys(value, branches);
    const extras = Object.fromEntries(
      [...inputKeys].flatMap(([key, candidates]) => {
        if (candidates !== undefined) return [];
        const entry = value[key];
        return entry !== undefined || mode === 'merge'
          ? [[key, entry] as const]
          : [];
      }),
    );
    const object =
      mode === 'merge'
        ? mergeObjectValue(split.object, extras)
        : clearOmissions
          ? extras
          : { ...split.object, ...extras };
    sources.set(source.slot, {
      ...split,
      rawContainer: 'object',
      value: undefined,
      object,
      array: layout && !clearsArray ? split.array : undefined,
    });
    if (context.isDeparture) return;
    if (!layout || clearsArray)
      discardItemSubtrees(context, branches, split, 0);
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
          (terminalObject && hasOwnProperty(terminalObject, name)) ||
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
    const clearsObject = isPlainObject(previous?.value) && mode !== 'fill';
    sources.set(source.slot, {
      ...split,
      value: undefined,
      rawContainer: 'array',
      object: layout && !clearsObject ? split.object : undefined,
      array: { length: value.length, rawExtras },
    });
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
    object: kind === 'object' ? undefined : split.object,
    array:
      clearsArray || kind === 'array' || !split.array
        ? undefined
        : { ...split.array, rawExtras: [] },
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
