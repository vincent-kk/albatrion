import type { ProjectedField } from '../../types/projectedField';

/**
 * Supply each virtual field with the local readings of its authored members.
 * @param children - One object's child readings, in their bound occurrence order
 * @returns Children with virtual local tuples and unchanged output values
 */
export const readVirtualTuples = (
  children: readonly ProjectedField[],
): readonly ProjectedField[] => {
  if (!children.some((child) => child.isLive && child.template.fields !== undefined))
    return children;
  const live = new Map(
    children
      .filter((child) => child.isLive && child.template.kind !== 'virtual')
      .map((child) => [child.source.path.at(-1), child]),
  );
  return children.map((child) => {
    if (!child.isLive || child.template.fields === undefined) return child;
    return {
      ...child,
      value: child.template.fields.map((name) => live.get(name)?.value),
    };
  });
};
