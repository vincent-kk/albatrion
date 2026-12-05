import { joinPointer, parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type { ModelValue } from '../../../types/modelData';
import { readOutput } from '../../../utils/readings/readOutput';
import type { ProjectedField } from '../../types/projectedField';
import { readObjectContribution } from './assembleFieldProjection/objectProjection';
import { readArrayContribution } from './assembleFieldProjection/readArrayContribution';
import { arrayProjections, objectProjections } from './utils/projectionReadings';
import { rememberCompoundValue } from './compoundValue/rememberCompoundValue';

/**
 * Resolve a published address without assembling the unobserved object ancestors.
 * @param root - Current projection version
 * @param pointer - Bound canonical data address
 * @param observe - Whether a register consumes the returned immutable value
 * @returns Output of the selected route, preserving own-key and array semantics
 */
export function readProjectionOutput(root: ProjectedField, pointer: string, observe?: true): ModelValue {
  let field = root;
  let offset = 0;
  const parts = parsePointerSegments(pointer);
  for (; offset < parts.length; offset++) {
    const object = objectProjections.get(field);
    const name = parts[offset];
    if (typeof name !== 'string') return undefined;
    const array = arrayProjections.get(field);
    const contribution = object
      ? readObjectContribution(object, name)
      : array && readArrayContribution(array, name, offset + 1 < parts.length);
    if (!contribution) break;
    if ('child' in contribution) field = contribution.child;
    else {
      const value = readOutput(contribution.value, joinPointer(parts.slice(offset + 1)));
      return observe ? rememberCompoundValue(value) : value;
    }
  }
  const value = readOutput(field.output, offset === 0 ? pointer : joinPointer(parts.slice(offset)));
  return observe ? rememberCompoundValue(value) : value;
}
