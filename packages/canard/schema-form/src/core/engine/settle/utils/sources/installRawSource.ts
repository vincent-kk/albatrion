import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintNode } from '../../../blueprint';
import type { ModelValue } from '../../types/modelData';
import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { readObjectInputKeys } from '../writes/readObjectInputKeys';
import { discardItemSubtrees } from './discardItemSubtrees';
import { findTemplate } from './findTemplate';
import { markItemInput } from './markItemInput';
import { readContainerKind } from './readContainerKind';
import { readSourceAt } from './readSourceAt';
import { readSplitContainerLayout } from './readSplitContainerLayout';
import { splitSource } from './splitSource';

/**
 * Install one already authorized raw payload at a known binding.
 * @param context - Working store and write extent; a merge keeps the unnamed keys of objects
 * only, so an array or a non-object value it names replaces that place whole
 * @param selected - Template admitting the binding before this write
 * @param target - Slot receiving the payload
 * @param value - Raw value to install, possibly an explicit clear
 * @param host - Enclosing layout that describes the alternatives of a named target
 */
export function installRawSource(
  context: SourceInstall,
  selected: BlueprintNode,
  target: FieldSource,
  value: ModelValue,
  host?: BlueprintNode,
): void {
  if (selected.kind === 'virtual') return;
  const layout = readSplitContainerLayout(selected, target.path, host);
  const isObject = isPlainObject<Readonly<Record<string, ModelValue>>>(value);
  const isArrayValue = isModelArray(value);
  const template = isObject
    ? (layout?.object ?? selected)
    : isArrayValue
      ? (layout?.array ?? selected)
      : selected;
  const source =
    target.template === template.id
      ? target
      : { ...target, template: template.id };
  const { sources, baseline, mode } = context;
  // A supplied null is present data even where an item reads it as empty; a fill writes only absence.
  if (mode === 'fill' && source.value === null) return;
  context.recordSourceWrite?.(source.path);
  context.recordItemWrite?.(source, selected);
  if (template.strategy === 'terminal') {
    const {
      object: _object,
      array: _array,
      rawContainer: _container,
      ...binding
    } = source;
    sources.set(source.slot, { ...binding, storage: 'whole', value });
    return;
  }
  const split = splitSource(source);
  const clearOmissions = mode === 'replace';
  if (isObject) {
    template.materializeChildren?.();
    const inputKeys = readObjectInputKeys(value, [template]);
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
    if (!layout) discardItemSubtrees(context, template, split, 0);
    const names = new Set<string>();
    for (const { name } of template.childEntries) {
      if (names.has(name)) continue;
      names.add(name);
      const path = [...source.path, name];
      const node = findTemplate(template, path, source.slot, sources, baseline);
      if (!node) continue;
      const child = readSourceAt(sources, node, path, source);
      const wasLive =
        child.instance !== undefined && baseline.fields.has(child.instance);
      if (inputKeys.has(name))
        installRawSource(context, node, child, value[name], template);
      else if (
        clearOmissions &&
        (wasLive ||
          context.wasSuppliedInStep?.(child) ||
          (context.resetsScope && sources.has(child.slot)))
      )
        installRawSource(context, node, child, undefined, template);
    }
    return;
  }
  if (isArrayValue) {
    template.materializeChildren?.();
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
    const fixed = template.prefixItems?.length ?? 0;
    const installedLength = Math.max(fixed, value.length);
    if (!context.isDeparture)
      discardItemSubtrees(context, template, split, installedLength);
    for (let index = 0; index < installedLength; index++) {
      const path = [...source.path, index];
      const item = findTemplate(template, path, source.slot, sources, baseline);
      if (!item) {
        if (index < value.length)
          rawExtras.push({ index, value: value[index] });
        continue;
      }
      const child = readSourceAt(sources, item, path, source);
      if (context.isDeparture && sources.has(child.slot)) continue;
      if (index >= value.length) {
        const wasLive =
          child.instance !== undefined && baseline.fields.has(child.instance);
        if (
          whole.mode === 'replace' &&
          (wasLive || context.resetsScope || context.wasSuppliedInStep?.(child))
        )
          installRawSource(whole, item, child, undefined, template);
        continue;
      }
      installRawSource(
        whole,
        item,
        markItemInput(template, child),
        value[index],
        template,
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
        : { length: split.array.length, rawExtras: [] },
  });
  if (context.isDeparture) return;
  if (kind === 'array') discardItemSubtrees(context, template, split, 0);
  if (kind !== 'object' || mode === 'fill') return;
  for (const { name, node } of template.childEntries) {
    const child = readSourceAt(sources, node, [...source.path, name], source);
    const wasLive =
      child.instance !== undefined && baseline.fields.has(child.instance);
    if (
      wasLive ||
      context.wasSuppliedInStep?.(child) ||
      (context.resetsScope && sources.has(child.slot))
    )
      installRawSource(context, node, child, undefined, template);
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
