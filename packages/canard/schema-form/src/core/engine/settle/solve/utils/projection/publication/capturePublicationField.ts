import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';
import { publicationCapture } from './publicationCapture';
import type { PublicationField } from './PublicationField';

/**
 * Take only local channels that differ from the child's own publication.
 * @param field - Child already reached by native assembly
 * @param localOutput - Exact alias installed in this owner's position
 * @returns The sparse exception and its descendants, when either exists.
 */
export function capturePublicationField(field: ProjectedField, localOutput: ModelValue): PublicationField | undefined {
  if (!field.isLive) return undefined;
  const { value, output } = field;
  const capture = publicationCapture.current;
  const nested = value !== null && typeof value === 'object' ? capture?.branches.get(value) : undefined;
  const native = capture?.differsInReading(field)
    ? { slot: field.source.slot, types: field.types, rank: field.rank } : undefined;
  if (capture && native) capture.hasNativeObservations = true;
  if (output !== undefined && Object.is(value, output) && Object.is(localOutput, output))
    return nested || native ? { children: nested, native } : undefined;
  return { local: { value, localOutput }, children: nested, native };
}
