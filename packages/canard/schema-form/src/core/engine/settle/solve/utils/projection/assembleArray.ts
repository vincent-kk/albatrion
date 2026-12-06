import type { ModelValue } from '../../../types/modelData';
import type { ProjectedField } from '../../types/projectedField';
import { capturePublicationChildren } from './publication/capturePublicationChildren';
import { emptyPosition } from './assembleArray/emptyPosition';

/**
 * Assemble projected positions and raw extras in index order.
 * @param input - Raw array reconstructed from its stored positions, or a proposed array
 * @param children - Child readings of the selected field, one per address
 * @param composesClosure - Use accepted local values and dense placeholders for transfer
 * @param retainedCount - Child positions admitted independently of the own array source
 * @returns Owned array with solved placeholders before the host's output options
 */
export function assembleArray(
  input: readonly ModelValue[] | undefined,
  children: readonly ProjectedField[],
  composesClosure = false,
  retainedCount = 0,
): readonly ModelValue[] {
  let count = Math.max(input?.length ?? 0, retainedCount);
  const positions = new Map<number, ProjectedField>();
  const observes = capturePublicationChildren();
  for (const child of children) {
    const index = child.source.path.at(-1);
    if (typeof index !== 'number') continue;
    positions.set(index, child);
    const output = child.output;
    if (output !== undefined) count = Math.max(count, index + 1);
    observes.record(child, output);
  }
  const value = Array.from({ length: count }, (_, index) => {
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
    return value === undefined
      ? emptyPosition(child, (position) => observes.recordPosition(child, position))
      : value;
  });
  return observes.finish(value);
}
