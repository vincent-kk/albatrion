import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type {
  Reading,
  Template,
} from '../../../../__tests__/step-reference/types';
import type { ApplyFiringWrites } from '../../../types/reactions';

/**
 * Supply the operation's target capability in isolated reaction tests.
 * @param root - Shape fixture, which can omit types that a mounted blueprint requires
 * @param readings - Same selected containers supplied to both layer implementations
 * @returns Validates the proposed entries without reading any reference handler result
 */
export function fixtureTargetAdmission(
  root: Template | undefined,
  readings: ReadonlyMap<string, Reading>,
): ApplyFiringWrites {
  return (writes, _, refusal) => {
    for (const { target, origin } of writes) {
      if (!('segments' in target)) throw new Error('Expected decoded target');
      let template = root;
      let path = '';
      for (const segment of target.segments) {
        const name = template?.properties.get(segment);
        const index = Number(segment);
        const item =
          Number.isInteger(index) && index >= 0 && String(index) === segment
            ? (template?.prefixItems?.[index] ?? template?.items)
            : undefined;
        const types = readings.get(path)?.types;
        template =
          types?.includes('array') && !types.includes('object')
            ? (item ?? name)
            : (name ?? item);
        path = appendSegment(path, segment);
      }
      if (!template) return { path, address: origin.address ?? path };
    }
    return refusal;
  };
}
