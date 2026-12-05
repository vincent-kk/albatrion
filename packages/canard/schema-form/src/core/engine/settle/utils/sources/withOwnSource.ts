import type { FieldSource, FieldSourceContent } from '../../types/sourceState';

/**
 * Install a tagged own source at an existing binding.
 * @param source - Binding whose previous own payload is being replaced.
 * @param contents - One own portion, split or whole.
 * @param itemBindingCount - Bound on positional child slots that still exist.
 * @param retainedItemCount - Additional positions admitted for kept children.
 * @returns The same binding with the new payload and separate position memory.
 */
export function withOwnSource(
  source: FieldSource,
  contents: FieldSourceContent,
  itemBindingCount = source.itemBindingCount ?? 0,
  retainedItemCount?: number,
): FieldSource {
  const {
    storage: _storage,
    rawContainer: _container,
    value: _value,
    object: _object,
    array: _array,
    itemBindingCount: _bound,
    retainedItemCount: _retained,
    ...binding
  } = source;
  if (contents.storage !== 'split') return { ...binding, ...contents };
  const bound = Math.max(
    itemBindingCount,
    contents.array?.length ?? 0,
    retainedItemCount ?? 0,
  );
  return {
    ...binding,
    ...contents,
    ...(bound > 0 && { itemBindingCount: bound }),
    ...(retainedItemCount !== undefined && { retainedItemCount }),
  };
}
