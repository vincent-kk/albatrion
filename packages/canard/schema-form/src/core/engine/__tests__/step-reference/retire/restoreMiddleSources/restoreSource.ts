import { arraySlots } from '../../arraySlots';
import { isArrayTemplate } from '../../isArrayTemplate';
import { replaceOwnSource } from '../../replaceOwnSource';
import type { Slot, Template } from '../../types';

/**
 * Restore one candidate's own source and array extent from the caller's writes.
 * @param template - Schema of the stored occurrence.
 * @param source - Working source to restore.
 * @param original - Caller source of the same candidate, when present.
 */
export function restoreSource(
  template: Template,
  source: Slot,
  original: Slot | undefined,
): void {
  // decisions.md: “The length of an array is the array's”.
  replaceOwnSource(source, original?.raw, original?.itemCount);
  source.nodeType = original?.nodeType;
  if (!isArrayTemplate(template)) return;
  const items = arraySlots(source);
  const originalItems =
    (original && arraySlots(original)) ??
    new Map(
      [...items].filter(
        ([key]) => Number(key) < (template.prefixItems?.length ?? 0),
      ),
    );
  const restored = restoreChildSlots(originalItems, items);
  if (source.itemChildren) {
    source.itemChildren = restored;
    if (original)
      source.children = restoreChildSlots(original.children, source.children);
  } else source.children = restored;
}

/**
 * Restore membership while letting each surviving child settle its own source.
 * @param caller - Slots at the caller's positions or names.
 * @param working - Slots left by the final Solve.
 * @returns The caller's membership with current slots at matching identities.
 */
function restoreChildSlots(
  caller: ReadonlyMap<string, Slot>,
  working: ReadonlyMap<string, Slot>,
): Map<string, Slot> {
  return new Map(
    [...caller].map(([key, before]) => {
      const after = working.get(key);
      return [key, after?.id === before.id ? after : before];
    }),
  );
}
