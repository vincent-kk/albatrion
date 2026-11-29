import type { Solved } from '../../../../__tests__/step-reference/solve';
import type { Field } from '../../../../__tests__/step-reference/types';
import type { DefaultPlace } from '../../../types/solvedState';

import { readFieldPath } from './readFieldPath';
import { toModelValue } from './toModelValue';

/**
 * Project one selected default and its comparison against the current reading.
 * @param field - Reference occurrence under consideration.
 * @param solved - Complete solution in which it may have a selected default.
 * @returns The proposal, or undefined when no live default supplies a value.
 */
export function readDefaultPlace(field: Field, solved: Solved): DefaultPlace | undefined {
  const { slot, template } = field;
  const reading = solved.projection.bySlot.get(slot.id);
  const selected = solved.projection.selected.get(slot.id);
  const value = toModelValue(selected?.defaultValue);
  if (!reading?.isLive || value === undefined) return undefined;
  return {
    rule: {
      instance: slot.instance,
      declaration: String(selected?.defaultOrder ?? template.order),
      schemaPath: template.schemaPath,
    },
    path: readFieldPath(field),
    slot: String(slot.id),
    value,
    order: [template.order],
    preorder: template.order,
    arrayPositions: field.position,
    isEffective: value !== reading.output,
  };
}
