import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';
import { capturePublicationField } from './capturePublicationField';
import { publicationCapture } from './publicationCapture';
import type { PublicationField } from './PublicationField';

/**
 * Bind native child data to the assembled value that owns its exact aliases.
 * @param value - Object or array produced by one assembly
 * @param children - Already opened projected children in assembly order
 * @param items - Exact array placeholders when the assembly is positional
 * @returns The same native assembly value, with no publishing work postponed until close.
 */
export function capturePublicationChildren<Value extends object>(
  value: Value, children: readonly ProjectedField[], items?: readonly ModelValue[],
): Value {
  const table = publicationCapture.current;
  if (!table) return value;
  const captures = new Map<string, PublicationField>();
  for (const field of children) {
    const index = field.source.path.at(-1);
    const capture = capturePublicationField(field, typeof index === 'number' ? items?.[index] : undefined);
    if (capture.live || !captures.has(field.pointer)) captures.set(field.pointer, capture);
    if (field.template.kind === 'virtual')
      for (const [pointer, nested] of capture.live?.children ?? [])
        if (!captures.has(pointer)) captures.set(pointer, nested);
  }
  table.set(value, captures);
  return value;
}
