import type { initialSources } from '../../../../__tests__/step-reference/initialSources';
import { isEqualWrite } from '../../../../__tests__/step-reference/isEqualWrite';
import { keptSource } from '../../../../__tests__/step-reference/keptSource';
import { selectedContainer } from '../../../../__tests__/step-reference/selectedContainer';
import type { Solved } from '../../../../__tests__/step-reference/solve';
import type { Field } from '../../../../__tests__/step-reference/types';
import type { DefaultPlace } from '../../../types/solvedState';
import { readFieldPath } from './readFieldPath';
import { toModelValue } from './toModelValue';

/**
 * Project one selected default and its comparison against the current reading.
 * @param field - Reference occurrence under consideration.
 * @param solved - Complete solution in which it may have a selected default.
 * @param load - Protected entries at the current step of a scoped load.
 * @returns The proposal, or undefined when no live default supplies a value.
 */
export function readDefaultPlace(
  field: Field,
  solved: Solved,
  load?: ReturnType<typeof initialSources>,
): DefaultPlace | undefined {
  const { slot, template } = field;
  const reading = solved.projection.bySlot.get(slot.id);
  const selected = solved.projection.selected.get(slot.id);
  const value = toModelValue(selected?.defaultValue);
  if (!reading?.isLive || value === undefined) return undefined;
  const initial = load?.covers(field.path)
    ? load.forReadings(solved.projection.readings)
    : undefined;
  const entries = initial?.defaultEntries(field.path, value);
  const proposal = initial
    ? entries === undefined
      ? undefined
      : initial.defaultWrite(
          field.path,
          entries,
          keptSource(slot, true, selectedContainer(reading.types)),
        )
    : value;
  const isEffective =
    proposal !== undefined &&
    !isEqualWrite(reading.output, proposal, reading.isMisfit === true);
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
    isEffective,
  };
}
