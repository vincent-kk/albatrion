// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { DefaultRawSource } from '../../../../../../types/defaultProjection';
import type { ProjectedField } from '../../../../../../types/projectedField';

/**
 * Bind raw source facts so a lazy default still reads the same held values and named children.
 * @param root - Selected field receiving a protected default
 * @returns Ordered source inputs for the default's uncopied current value
 */
export function captureDefaultRawSource(
  root: ProjectedField,
): DefaultRawSource {
  const result: {
    held: DefaultRawSource['held'];
    children?: [string, DefaultRawSource][];
  } = {
    held: root.held,
  };
  const pending = [{ field: root, source: result }];
  for (const { field, source } of pending) {
    if (!field.hasChildLayout) continue;
    const children: [string, DefaultRawSource][] = [];
    source.children = children;
    for (const child of field.children) {
      const token = child.source.path.at(-1);
      if (typeof token !== 'string' || child.template.kind === 'virtual')
        continue;
      const childSource = { held: child.held };
      children.push([token, childSource]);
      pending.push({ field: child, source: childSource });
    }
  }
  return result;
}
