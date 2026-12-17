import type { Nullable } from '@aileron/declare';

import {
  JSONPointer as $,
  appendFormattedSegment,
  formatSegment,
} from '@/schema-form/helpers/jsonPointer';
import {
  FIELD_RECORD_PATH,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import type { FieldNodeRecord } from '../types/record';
import { captureFieldNodeChange } from './captureFieldNodeChange';

/** Rebind a node's direct identity; callers rebind affected descendants separately. */
export const updateFieldNodeNameAndPath = <
  Self extends { path: string; depth: number },
>(
  node: FieldNodeRecord<Self>,
  name: string,
  parent: Nullable<Self>,
): void => {
  node.__parent__ = parent;
  node.name = name;
  node.escapedName = formatSegment(name);
  node.path = captureFieldNodeChange(
    node,
    FIELD_RECORD_PATH,
    parent === null
      ? $.Root
      : appendFormattedSegment(parent.path, node.escapedName),
  );
  node.depth = parent === null ? 0 : parent.depth + 1;
};
