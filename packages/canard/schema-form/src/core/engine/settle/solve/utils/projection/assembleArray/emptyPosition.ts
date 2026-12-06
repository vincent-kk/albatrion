import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';

/**
 * Supply the empty value of a position's solved kind, or the first authored kind while inactive.
 * @param field - A single position's current reading
 * @param observe - Records the exact object when this position supplies one
 * @returns An empty container for an unambiguous container kind, otherwise null
 */
export function emptyPosition(field: ProjectedField, observe?: (value: ModelValue) => void): ModelValue {
  const kinds = field.types.filter((type) => type !== 'null');
  const kind = field.isLive
    ? kinds.length === 1
      ? kinds[0]
      : undefined
    : field.inactiveKind;
  const position = kind === 'array' ? [] : kind === 'object' ? {} : null;
  if (position !== null) observe?.(position);
  return position;
}
