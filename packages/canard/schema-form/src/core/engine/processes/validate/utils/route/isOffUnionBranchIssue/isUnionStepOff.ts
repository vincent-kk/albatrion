import {
  JSONPointer as $,
  appendSegment,
} from '@/schema-form/helpers/jsonPointer';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { readBoundFragments } from './readBoundFragments';
import type { WalkStep } from './walkReading';

/**
 * Decide one union step at its host.
 * @param step - A `oneOf/<i>` or `anyOf/<i>` step of a closed object.
 * @param host - Occurrence the step applies at.
 * @param fragments - The blueprint's fragment table.
 * @param isActive - Committed branch evidence.
 * @returns True when the branch is bound and uncommitted while another branch of the union is committed.
 */
export const isUnionStepOff = <Self extends FieldNodeRecord<Self>>(
  step: WalkStep,
  host: Self,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const union = appendSegment(step.owner, step.keyword);
  const branch = appendSegment(union, step.argument ?? EMPTY_STRING);
  const bound = readBoundFragments(host, fragments);
  const copies = bound.filter((fragment) => fragment.schemaPath === branch);
  if (!copies.length || copies.some((copy) => isActive(copy, host)))
    return false;
  return bound.some(
    (fragment) =>
      fragment.schemaPath !== branch &&
      fragment.schemaPath.startsWith(union + $.Separator) &&
      /^\d+$/.test(fragment.schemaPath.slice(union.length + 1)) &&
      isActive(fragment, host),
  );
};
