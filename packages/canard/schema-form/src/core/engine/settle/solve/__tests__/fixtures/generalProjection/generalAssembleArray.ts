import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';

/**
 * Assemble projected positions and raw extras in index order.
 * @param input - Raw array reconstructed from its stored positions, or a proposed array
 * @param children - Child readings of the selected field, one per address
 * @param composesClosure - Use accepted local values and dense placeholders for transfer
 * @param retainedCount - Child positions admitted independently of the own array source
 * @returns Owned array with solved placeholders before the host's output options
 */
export function generalAssembleArray(
  input: readonly ModelValue[] | undefined,
  children: readonly ProjectedField[],
  composesClosure = false,
  retainedCount = 0,
): readonly ModelValue[] {
  let count = Math.max(input?.length ?? 0, retainedCount);
  const positions = new Map<number, ProjectedField>();
  for (const child of children) {
    const index = child.source.path.at(-1);
    if (typeof index !== 'number') continue;
    positions.set(index, child);
    if (child.output !== undefined) count = Math.max(count, index + 1);
  }
  return Array.from({ length: count }, (_, index) => {
    const child = positions.get(index);
    if (!child) {
      const value = input?.[index];
      return value === undefined && composesClosure ? null : value;
    }
    const value = composesClosure
      ? child.isLive
        ? child.closureValue
        : undefined
      : child.output;
    return value === undefined ? emptyPosition(child) : value;
  });
}

/**
 * Supply the empty value of a position's solved kind, or the first authored kind while inactive.
 * @param field - A single position's current reading
 * @returns An empty container for an unambiguous container kind, otherwise null
 */
function emptyPosition(field: ProjectedField): ModelValue {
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
