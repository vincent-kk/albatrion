// Frozen for judge W from src/core/engine/settle/solve/utils/view/utils/captureDefaultRawSource.ts at 544b08ba1.
import type { DefaultRawSource } from '@/schema-form/core/engine/settle/solve/types/defaultProjection';
import type { ProjectedField } from '@/schema-form/core/engine/settle/solve/types/projectedField';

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
