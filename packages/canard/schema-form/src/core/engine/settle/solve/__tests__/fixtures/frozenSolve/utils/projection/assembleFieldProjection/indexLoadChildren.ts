// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { FieldPath } from '../../../../../../../types/address';
import type { ProjectedField } from '../../../../../../types/projectedField';

/**
 * Build the direct child index for load protection reads.
 * @param children - Child contributions in authored order
 * @returns Selected typed positions except virtual views
 */
export function indexLoadChildren(
  children: readonly ProjectedField[],
): ReadonlyMap<FieldPath[number], ProjectedField> {
  return new Map(
    children.flatMap((child) => {
      const token = child.source.path.at(-1);
      return token === undefined || child.template.kind === 'virtual'
        ? []
        : [[token, child] as const];
    }),
  );
}
