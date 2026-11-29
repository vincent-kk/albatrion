import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { append } from './append';
import { arrayItemTemplate } from './arrayItemTemplate';
import { createSlot } from './createSlot';
import { fillMissing } from './fillMissing';
import { isArrayTemplate } from './isArrayTemplate';
import { isRecord } from './isRecord';
import { mergeValue } from './mergeValue';
import type { Lineage, Reading, Slot, Template, Value, Write } from './types';
import { recordItemFoldWrite } from './writeSource/recordItemFoldWrite';

/** Snapshot and allocation context for a source write. */
export interface WriteContext {
  /** Liveness used when an object omits a path. */
  before: Map<string, Reading>;
  /** Original sources for an injection layer's inactive overlaps. */
  layer?: Map<number, Slot>;
  /** Allocates identities for fresh array slots. */
  allocate: () => number;
  /** Counts carried by the source of an automatic write. */
  lineage: Lineage;
  /** Default writes preserve omitted descendants; initial payloads are already filtered. */
  defaultMode?: 'fill' | 'initial';
  /** A caller merge preserves omitted object keys. */
  isMerge?: boolean;
  /** Departure handles established descendants with their own settings. */
  preserveChildSources?: true;
}

/**
 * Apply one effective replacement to the source tree.
 * @param root - Source slots owned by the operation.
 * @param schema - Structural template of the form.
 * @param write - Canonical target and replacement value.
 * @param context - Fixed liveness and identity allocation for this operation.
 */
export function writeSource(
  root: Slot,
  schema: Template,
  write: Write,
  context: WriteContext,
): void {
  if (write.path === '') {
    replace(root, schema, '', write.value, context);
    return;
  }
  let slot = root;
  let template = schema;
  for (const token of write.path.slice(1).split('/')) {
    if (template.virtualMembers)
      throw new OutsideReferenceError(
        'write below virtual group: ' + write.path,
      );
    recordItemFoldWrite(slot);
    if ('pendingChildren' in slot)
      createSlot(template, context.allocate, context.lineage, slot);
    const name = token.replace(/~1/g, '/').replace(/~0/g, '~');
    if (isArrayTemplate(template) && /^(0|[1-9][0-9]*)$/.test(name)) {
      const index = Number(name);
      if (!Number.isSafeInteger(index) || index >= 2 ** 32 - 1)
        throw new OutsideReferenceError('path: ' + write.path);
      for (
        let indexToAdd = slot.children.size;
        indexToAdd <= index;
        indexToAdd++
      ) {
        const item = arrayItemTemplate(template, indexToAdd);
        if (!item) throw new OutsideReferenceError('prefixItems: list tail');
        slot.children.set(
          String(indexToAdd),
          createSlot(item, context.allocate, context.lineage),
        );
      }
      slot.raw = [];
      slot.itemCount = Math.max(slot.itemCount ?? 0, index + 1);
    } else if (template.properties.has(name)) {
      if (!isRecord(slot.raw)) slot.raw = {};
    } else throw new OutsideReferenceError('path: ' + write.path);
    const child = slot.children.get(name);
    const childTemplate =
      template.properties.get(name) ??
      arrayItemTemplate(template, Number(name));
    if (!child || !childTemplate)
      throw new OutsideReferenceError('path: ' + write.path);
    slot = child;
    template = childTemplate;
  }
  replace(slot, template, write.path, write.value, context);
}

/**
 * Record a whole write, distributing known object keys or array positions.
 * @param slot - Source slot being replaced.
 * @param template - Structural template for the slot.
 * @param path - Current canonical pointer.
 * @param value - Incoming raw data.
 * @param context - Write policy and operation-owned resources.
 */
function replace(
  slot: Slot,
  template: Template,
  path: string,
  value: Value,
  context: WriteContext,
): void {
  if (template.virtualMembers) return;
  if (
    context.defaultMode === 'fill' &&
    slot.raw !== undefined &&
    (!isRecord(slot.raw) || !isRecord(value))
  )
    return;
  recordItemFoldWrite(slot);
  if ('pendingChildren' in slot && (isRecord(value) || Array.isArray(value)))
    createSlot(template, context.allocate, context.lineage, slot);
  if (isArrayTemplate(template)) {
    const fixed = template.prefixItems?.length ?? 0;
    if (Array.isArray(value)) {
      slot.raw = [];
      slot.itemCount = value.length;
      const next = new Map<string, Slot>(
        context.preserveChildSources ? slot.children : undefined,
      );
      const itemContext = context.isMerge
        ? { ...context, isMerge: false }
        : context;
      for (let index = 0; index < Math.max(fixed, value.length); index++) {
        const item = arrayItemTemplate(template, index);
        if (!item) throw new OutsideReferenceError('prefixItems: list tail');
        const name = String(index);
        const target = append(path, name);
        const existing = slot.children.get(name);
        const child =
          existing ?? createSlot(item, context.allocate, context.lineage);
        if (context.preserveChildSources && existing) continue;
        const childContext = context.preserveChildSources
          ? { ...itemContext, preserveChildSources: undefined }
          : itemContext;
        if (index < value.length)
          replace(child, item, target, value[index], childContext);
        else if (!context.defaultMode) omit(child, item, target, childContext);
        next.set(name, child);
      }
      slot.children = next;
    } else {
      slot.raw = context.isMerge ? mergeValue(slot.raw, value) : value;
      slot.itemCount = undefined;
      if (context.preserveChildSources) return;
      for (const [name, child] of slot.children) {
        const index = Number(name);
        const item = template.prefixItems?.[index];
        if (!item) slot.children.delete(name);
        else if (!context.defaultMode)
          omit(child, item, append(path, name), context);
      }
    }
    return;
  }
  if (template.properties.size === 0) {
    slot.raw = context.isMerge ? mergeValue(slot.raw, value) : value;
    return;
  }
  const keys = isRecord(value) ? value : {};
  const extras = Object.fromEntries(
    Object.entries(keys).filter(([name]) => !template.properties.has(name)),
  );
  slot.raw = isRecord(value)
    ? context.defaultMode === 'fill'
      ? fillMissing(slot.raw, extras, { shallow: true })
      : context.isMerge
        ? mergeValue(slot.raw, extras)
        : extras
    : value;
  if (context.preserveChildSources) return;
  for (const [name, child] of slot.children) {
    const childTemplate = template.properties.get(name);
    if (!childTemplate) continue;
    const target = append(path, name);
    if (hasOwnProperty(keys, name)) {
      replace(child, childTemplate, target, keys[name], context);
    } else if (!context.defaultMode && !(context.isMerge && isRecord(value))) {
      omit(child, childTemplate, target, context);
    }
  }
}

/**
 * Clear omitted live sources, preserving old inactive sources at their own paths.
 * @param slot - Each descendant affected by omission.
 * @param template - Structure needed for recursion.
 * @param path - Address used to query liveness.
 * @param context - Layer baseline and original sources if overlaps are merged.
 */
function omit(
  slot: Slot,
  template: Template,
  path: string,
  context: WriteContext,
): void {
  const isLive = context.before.get(path)?.isLive ?? true;
  if (isLive) {
    slot.raw = undefined;
    if (isArrayTemplate(template)) {
      slot.itemCount = undefined;
      for (const name of slot.children.keys())
        if (Number(name) >= (template.prefixItems?.length ?? 0))
          slot.children.delete(name);
    }
  } else {
    const original = context.layer?.get(slot.id);
    if (original) {
      slot.raw = original.raw;
      if (isArrayTemplate(template)) {
        slot.itemCount = original.itemCount;
        slot.children = original.children;
        return;
      }
    }
  }
  for (const [name, child] of slot.children) {
    const schema =
      template.properties.get(name) ??
      arrayItemTemplate(template, Number(name));
    if (schema) omit(child, schema, append(path, name), context);
  }
}
