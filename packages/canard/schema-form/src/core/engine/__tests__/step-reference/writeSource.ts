import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from './OutsideReferenceError';
import { acceptsSource } from './acceptsSource';
import { append } from './append';
import { arrayItemTemplate } from './arrayItemTemplate';
import { arraySlots } from './arraySlots';
import { createLineage } from './createLineage';
import { createSlot } from './createSlot';
import { decodeToken } from './decodeToken';
import { fillMissing } from './fillMissing';
import { isArrayTemplate } from './isArrayTemplate';
import { isRecord } from './isRecord';
import { mergeValue } from './mergeValue';
import { readNodeType } from './readNodeType';
import { replaceOwnSource } from './replaceOwnSource';
import { selectedContainer } from './selectedContainer';
import type { Lineage, Reading, Slot, Template, Value, Write } from './types';
import { clearArrayMembership } from './writeSource/clearArrayMembership';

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
  /** A whole write to a working terminal supplies its exact interior. */
  replacesOpaqueMembership?: true;
  /** Departure handles established descendants with their own settings. */
  preserveChildSources?: true;
  /** Whole portions distributed by an opening, available to its entering terminals. */
  openingSources?: WeakMap<Slot, Value>;
  /** Supplied portions available to a candidate admitted by the next Solve. */
  supplied?: WeakMap<Slot, 'whole' | 'descendant'>;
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
  let path = '';
  const tokens = write.path.slice(1).split('/');
  for (const [offset, token] of tokens.entries()) {
    if (template.virtualMembers)
      throw new OutsideReferenceError(
        'write below virtual group: ' + write.path,
      );
    if (context.supplied && !context.supplied.has(slot))
      context.supplied.set(slot, 'descendant');
    establishBirth(slot, context.lineage);
    if ('pendingChildren' in slot)
      createSlot(
        template,
        context.allocate,
        context.lineage,
        slot,
        undefined,
        'children',
      );
    const name = decodeToken(token);
    const named = template.properties.get(name);
    const kind = selectedContainer(context.before.get(path)?.types);
    const useItems =
      isArrayTemplate(template) &&
      /^(0|[1-9][0-9]*)$/.test(name) &&
      (!named || kind === 'array' || (!kind && Array.isArray(slot.raw)));
    let child: Slot | undefined;
    let childTemplate: Template | undefined;
    if (useItems) {
      const index = Number(name);
      if (!Number.isSafeInteger(index) || index >= 2 ** 32 - 1)
        throw new OutsideReferenceError('path: ' + write.path);
      const raw: Value[] = Array.isArray(slot.raw) ? slot.raw : [];
      const previousExtent = slot.itemCount ?? 0;
      const length = Math.max(previousExtent, index + 1);
      if (raw !== slot.raw || length !== slot.itemCount)
        replaceOwnSource(slot, raw, length);
      childTemplate = arrayItemTemplate(template, index);
      if (!childTemplate) {
        if (offset !== tokens.length - 1)
          throw new OutsideReferenceError('path: ' + write.path);
        raw[index] = write.value;
        return;
      }
      const items = arraySlots(slot);
      for (
        let indexToAdd = Math.min(items.size, previousExtent);
        indexToAdd <= index;
        indexToAdd++
      ) {
        const position = String(indexToAdd);
        const reserved = items.get(position);
        if (reserved) {
          if (indexToAdd >= previousExtent)
            establishBirth(reserved, context.lineage);
          continue;
        }
        const item = arrayItemTemplate(template, indexToAdd);
        if (!item) throw new OutsideReferenceError('prefixItems: list tail');
        items.set(
          position,
          createSlot(
            item,
            context.allocate,
            context.lineage,
            undefined,
            undefined,
            'children',
          ),
        );
      }
      child = items.get(name);
    } else if (named) {
      if (!isRecord(slot.raw)) {
        retainOutOfExtentItems(slot, path, context.before);
        replaceOwnSource(slot, {});
      }
      child = slot.children.get(name);
      childTemplate = named;
    } else throw new OutsideReferenceError('path: ' + write.path);
    if (!child || !childTemplate)
      throw new OutsideReferenceError('path: ' + write.path);
    slot = child;
    template = childTemplate;
    path = append(path, name);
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
    acceptsSource(slot.raw, context.before.get(path)?.types) &&
    (!isRecord(slot.raw) || !isRecord(value))
  )
    return;
  if (value !== undefined) establishBirth(slot, context.lineage);
  context.supplied?.set(slot, 'whole');
  context.openingSources?.set(slot, value);
  if (template.isTerminal || slot.isOpaque) {
    if (context.isMerge && isRecord(value)) {
      const reading = context.before.get(path);
      const base =
        !reading?.isLive || acceptsSource(slot.raw, reading.types)
          ? slot.raw
          : undefined;
      replaceOwnSource(slot, mergeValue(base, value, template));
    } else replaceOwnSource(slot, value);
    return;
  }
  if (context.before.get(path)?.strategy === 'terminal')
    context = { ...context, replacesOpaqueMembership: true };
  if ('pendingChildren' in slot && (isRecord(value) || Array.isArray(value)))
    createSlot(
      template,
      context.allocate,
      context.lineage,
      slot,
      undefined,
      'children',
    );
  const reading = context.before.get(path);
  const kind = selectedContainer(reading?.types);
  const previousValue = reading?.isLive ? reading.value : undefined;
  const previousObject = isRecord(previousValue) ? previousValue : undefined;
  if (slot.itemChildren) {
    if (
      Array.isArray(value) &&
      previousObject &&
      !context.defaultMode &&
      !context.preserveChildSources
    ) {
      for (const [name, child] of slot.children) {
        const schema = template.properties.get(name);
        if (!schema) continue;
        const target = append(path, name);
        if (
          !context.before.get(target)?.isLive &&
          hasOwnProperty(previousObject, name)
        )
          replace(child, schema, target, undefined, context);
        else omit(child, schema, target, context);
      }
    } else if (!Array.isArray(value)) {
      if (
        !context.defaultMode &&
        !context.preserveChildSources &&
        (Array.isArray(previousValue) || context.replacesOpaqueMembership)
      )
        clearArrayMembership(slot, template, context.allocate, context.lineage);
      else retainOutOfExtentItems(slot, path, context.before, true);
    }
  }
  if (
    isArrayTemplate(template) &&
    (!slot.itemChildren ||
      Array.isArray(value) ||
      (!isRecord(value) &&
        (kind === 'array' || (!kind && Array.isArray(slot.raw)))))
  ) {
    const fixed = template.prefixItems?.length ?? 0;
    const items = arraySlots(slot);
    if (Array.isArray(value)) {
      const previousExtent = slot.itemCount ?? 0;
      const raw: Value[] = [];
      replaceOwnSource(slot, raw, value.length);
      const next = new Map<string, Slot>(
        context.preserveChildSources ? items : undefined,
      );
      const itemContext = context.isMerge
        ? { ...context, isMerge: false }
        : context;
      for (let index = 0; index < Math.max(fixed, value.length); index++) {
        const item = arrayItemTemplate(template, index);
        if (!item) {
          raw[index] = value[index];
          continue;
        }
        const name = String(index);
        const target = append(path, name);
        const existing =
          index < value.length ||
          index >= previousExtent ||
          context.defaultMode ||
          context.preserveChildSources
            ? items.get(name)
            : undefined;
        const child =
          existing ??
          createSlot(
            item,
            context.allocate,
            context.lineage,
            undefined,
            undefined,
            'children',
          );
        if (context.preserveChildSources && existing) continue;
        const childContext = context.preserveChildSources
          ? { ...itemContext, preserveChildSources: undefined }
          : itemContext;
        if (index < value.length) {
          establishBirth(child, childContext.lineage);
          replace(child, item, target, value[index], childContext);
        }
        next.set(name, child);
      }
      if (slot.itemChildren) slot.itemChildren = next;
      else slot.children = next;
    } else {
      if (
        !slot.itemChildren &&
        !context.preserveChildSources &&
        !context.defaultMode
      )
        clearArrayMembership(slot, template, context.allocate, context.lineage);
      replaceOwnSource(
        slot,
        context.isMerge ? mergeValue(slot.raw, value) : value,
      );
    }
    return;
  }
  if (template.properties.size === 0) {
    const nodeType =
      reading?.nodeType ??
      readNodeType(template.base.types ?? template.staticNodeTypes ?? []);
    const stored =
      nodeType === 'array' && Array.isArray(value)
        ? Array.from({ length: value.length }, (_, index) => value[index])
        : nodeType === 'object' && isRecord(value) && !context.isMerge
          ? Object.fromEntries(
              Object.entries(value).filter(([, item]) => item !== undefined),
            )
          : value;
    replaceOwnSource(
      slot,
      context.isMerge ? mergeValue(slot.raw, stored) : stored,
    );
    return;
  }
  const keys = isRecord(value) ? value : {};
  const extras = Object.fromEntries(
    Object.entries(keys).filter(
      ([name, item]) =>
        !template.properties.has(name) &&
        (item !== undefined || context.isMerge),
    ),
  );
  const previous = slot.raw;
  const own = isRecord(value)
    ? context.defaultMode === 'fill'
      ? fillMissing(
          isRecord(previous) && acceptsSource(previous, reading?.types)
            ? previous
            : undefined,
          extras,
          { shallow: true },
        )
      : context.isMerge
        ? mergeValue(previous, extras)
        : extras
    : value;
  replaceOwnSource(slot, own);
  if (context.preserveChildSources) return;
  for (const [name, child] of slot.children) {
    const childTemplate = template.properties.get(name);
    if (!childTemplate) continue;
    const target = append(path, name);
    if (hasOwnProperty(keys, name)) {
      establishBirth(child, context.lineage);
      replace(child, childTemplate, target, keys[name], context);
    } else if (!context.defaultMode && !(context.isMerge && isRecord(value))) {
      if (
        previousObject &&
        !context.before.get(target)?.isLive &&
        hasOwnProperty(previousObject, name)
      )
        replace(child, childTemplate, target, undefined, context);
      else omit(child, childTemplate, target, context);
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
  const previous = context.before.get(path);
  const isLive =
    context.replacesOpaqueMembership ||
    !previous ||
    (previous.isLive && previous.instance === slot.instance);
  const clearsItems = isLive && isArrayTemplate(template);
  if (isLive) {
    if (clearsItems) {
      clearArrayMembership(slot, template, context.allocate, context.lineage);
    }
    replaceOwnSource(slot, undefined);
    if (clearsItems && !slot.itemChildren) return;
  } else {
    const original = context.layer?.get(slot.id);
    if (original) {
      replaceOwnSource(slot, original.raw, original.itemCount);
      slot.retainedItemCount = original.retainedItemCount;
      if (isArrayTemplate(template)) {
        slot.children = original.children;
        slot.itemChildren = original.itemChildren;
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
  for (const [name, child] of slot.itemChildren ?? []) {
    const schema = arrayItemTemplate(template, Number(name));
    if (schema) omit(child, schema, append(path, name), context);
  }
}

/**
 * Protect installed child slots when the ancestor's own array extent is replaced.
 * @param slot - Mixed container that can retain positions below another own kind.
 * @param path - Current pointer of the container.
 * @param before - Readings used to tell whether the positions are inactive.
 * @param keepLive - Whether this write delegates live children to departure.
 */
function retainOutOfExtentItems(
  slot: Slot,
  path: string,
  before: ReadonlyMap<string, Reading>,
  keepLive = false,
): void {
  for (const [key, item] of slot.itemChildren ?? [])
    if (
      Number(key) < (slot.itemCount ?? 0) &&
      (keepLive || !before.get(append(path, key))?.isLive)
    )
      item.isRetainedItem = true;
}

/**
 * Give a structural reservation its ancestry when a write installs the place.
 * @param slot - Addressed slot or enclosing container.
 * @param lineage - Ancestry carried by the allocating write.
 */
function establishBirth(slot: Slot, lineage: Lineage): void {
  if (!slot.birthPending) return;
  slot.lineage = createLineage([lineage]);
  delete slot.birthPending;
}
