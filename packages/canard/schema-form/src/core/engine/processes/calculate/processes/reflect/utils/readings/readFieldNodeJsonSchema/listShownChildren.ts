import { isArray } from '@winglet/common-utils/filter';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { FieldNodeRecord } from '../../../../../../../structures/record';

/** The children that a field shows in its settings. */
interface ShownChildren<Self> {
  /** Whether they are the items of a list, which its settings show by position. */
  readonly isList: boolean;
  /** In the order of the field. */
  readonly children: readonly Self[];
}

/**
 * List the children of a node that have a place in what it shows. The members of a virtual group stand beside it by their names.
 * @param node - The parent.
 * @returns Undefined at a value field, a virtual group, and an object without a child of which no declaration writes `properties`.
 */
export function listShownChildren<Self extends FieldNodeRecord<Self>>(
  node: Self,
): ShownChildren<Self> | undefined {
  const { children, behavior } = node;
  if (!children || behavior.type === NODE_TYPE_VIRTUAL) return undefined;
  const isList =
    behavior.type === SCHEMA_TYPE_ARRAY ||
    (behavior.type !== SCHEMA_TYPE_OBJECT && isArray(node.__value__));
  if (!isList && !children.length && !node.__hasAuthoredProperties__)
    return undefined;
  return {
    isList,
    children: children.filter(({ behavior: { type } }) => type !== NODE_TYPE_VIRTUAL),
  };
}
