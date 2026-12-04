// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { ModelValue } from '../../../../../../../types/modelData';
import type { ProjectedField } from '../../../../../../types/projectedField';

/**
 * Supply the empty value of a position's solved kind, or the first authored kind while inactive.
 * @param field - A single position's current reading
 * @returns An empty container for an unambiguous container kind, otherwise null
 */
export function emptyPosition(field: ProjectedField): ModelValue {
  const kinds = field.types.filter((type) => type !== 'null');
  const kind = field.isLive
    ? kinds.length === 1
      ? kinds[0]
      : undefined
    : field.inactiveKind;
  if (kind === 'array') return [];
  if (kind === 'object') return {};
  return null;
}
