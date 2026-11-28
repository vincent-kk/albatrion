import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { setDataProperty } from '@winglet/common-utils/object';

import {
  JSONPointer as $,
  appendSegment,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../record';
import { sameValue } from '../../../utils/compute/sameValue';
import { isCanonicalArrayIndex } from '../../../utils/paths/isCanonicalArrayIndex';
import { isNamedPointerSegments } from '../../../utils/paths/isNamedPointerSegments';
import { getLoadValue } from './getLoadValue';
import { setLoadValue } from './setLoadValue';

/**
 * Align resized arrays in one snapshot draft after their final shapes are known.
 * @param hosts - Live resized arrays in settlement registration order
 * @returns Nothing; existing slots and unrelated references are retained
 */
export const alignArraySnapshotSlots = <Self extends FieldNodeRecord<Self>>(
  hosts: readonly Self[],
): void => {
  if (!hosts.length) return;
  const runtime = hosts[0].runtime;
  let draft = runtime.loadSnapshot;
  const copies = new Map<object, Map<string, object>>();
  const draftContainers = new Set<object>();
  const holey = new Set<object>();
  const draftCopy = (source: unknown, path: string): object => {
    if (source !== null && typeof source === 'object') {
      if (draftContainers.has(source)) {
        if (isArray(source) && holey.has(source)) {
          for (let index = 0; index < source.length; index++)
            if (!(index in source)) source[index] = undefined;
          holey.delete(source);
        }
        return source;
      }
      let byPath = copies.get(source);
      const existing = byPath?.get(path);
      if (existing) return existing;
      const clone = isArray(source) ? [...source] : { ...source };
      if (!byPath) {
        byPath = new Map();
        copies.set(source, byPath);
      }
      byPath.set(path, clone);
      draftContainers.add(clone);
      return clone;
    }
    const clone = {};
    draftContainers.add(clone);
    return clone;
  };
  for (const host of hosts) {
    const previous = getLoadValue(draft, host.path);
    if (!isArray(previous) && host.__itemCount__ === 0) continue;
    const slots = isArray(previous)
      ? previous.slice(0, host.__itemCount__)
      : [];
    while (slots.length < host.__itemCount__) slots.push(undefined);
    if (sameValue(previous, slots)) continue;
    draftContainers.add(slots);
    holey.add(slots);
    if (!host.path) {
      draft = slots;
      continue;
    }
    const segments = parsePointerSegments(host.path);
    if (!isNamedPointerSegments(segments)) continue;
    let probe: unknown = draft;
    let byName = false;
    for (const segment of segments) {
      if (isArray(probe) && !isCanonicalArrayIndex(segment)) {
        byName = true;
        break;
      }
      probe =
        probe !== null &&
        typeof probe === 'object' &&
        hasOwnProperty(probe, segment)
          ? Reflect.get(probe, segment)
          : undefined;
    }
    if (byName) {
      draft = setLoadValue(draft, host.path, slots);
      continue;
    }
    let parent = draftCopy(draft, $.Root);
    draft = parent;
    let parentPath: string = $.Root;
    for (let index = 0; index < segments.length - 1; index++) {
      const segment = segments[index];
      parentPath = appendSegment(parentPath, segments[index]);
      const child = draftCopy(
        hasOwnProperty(parent, segment)
          ? Reflect.get(parent, segment)
          : undefined,
        parentPath,
      );
      if (isArray(parent) && Number(segment) > parent.length) holey.add(parent);
      setDataProperty(parent, segment, child);
      parent = child;
    }
    const segment = segments[segments.length - 1];
    if (isArray(parent) && Number(segment) > parent.length) holey.add(parent);
    setDataProperty(parent, segment, slots);
  }
  runtime.loadSnapshot = draft;
};
