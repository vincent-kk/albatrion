import { isArray, isFunction } from '@winglet/common-utils/filter';
import { clone } from '@winglet/common-utils/object';

import { isRecord } from '../../step-reference/isRecord';
import type { InactiveResolver, Schema } from '../../step-reference/types';
import { schemaNodes } from '../classification/schemaNodes';
import type { DepartureCall } from '../types';
import { observeResolver } from './observeResolver';

/**
 * Enumerate own and child-scoped departure controls in schema order.
 * @param schema - Authored root, including reference definitions
 * @returns Control objects that declare potential resolver slots
 */
function departureControls(schema: Schema) {
  return schemaNodes(schema).flatMap(({ controls }) =>
    !isRecord(controls)
      ? []
      : [
          controls,
          ...(isArray(controls.fields)
            ? controls.fields
                .filter(isRecord)
                .map((field) => field.controls)
                .filter(isRecord)
            : []),
        ],
  );
}

/**
 * Install observation wrappers on the authored resolver slots of one replay side.
 * @param schema - Shared source input, never edited
 * @param calls - Invocation stream for this replay side
 * @returns Independent schema if it declares any resolver, otherwise the original
 */
export function observeAuthoredDepartures(
  schema: Schema,
  calls: DepartureCall[],
): Schema {
  if (
    !departureControls(schema).some(({ inactiveValue }) =>
      isFunction(inactiveValue),
    )
  )
    return schema;
  const observed = clone(schema);
  for (const [index, controls] of departureControls(observed).entries())
    if (isFunction<InactiveResolver>(controls.inactiveValue))
      controls.inactiveValue = observeResolver(
        controls.inactiveValue,
        calls,
        `authored/${index}`,
      );
  return observed;
}
