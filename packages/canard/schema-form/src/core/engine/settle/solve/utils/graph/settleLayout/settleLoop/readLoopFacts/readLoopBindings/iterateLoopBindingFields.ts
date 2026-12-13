import type { ProjectedField } from '../../../../../../types/projectedField';

/**
 * Visit the admitted binding branches in their original breadth-first order.
 * @param root - Bound root field of the current layout
 * @param children - Root branches potentially supplying a consumed fact
 * @yields One field, including latent equation routes where present
 */
export function* iterateLoopBindingFields(
  root: ProjectedField,
  children: readonly ProjectedField[],
): IterableIterator<ProjectedField> {
  const pending = [root, ...children];
  for (const field of pending) {
    yield field;
    if (field !== root)
      pending.push(...(field.equationChildren ?? field.children));
  }
}
