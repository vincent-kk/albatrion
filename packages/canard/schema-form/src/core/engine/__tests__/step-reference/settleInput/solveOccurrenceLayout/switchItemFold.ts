import type { CompiledTemplate } from '../../compileSchema/compiledTemplate';
import { itemFoldKey } from '../../compileSchema/itemFoldKey';
import { createSlot } from '../../createSlot';
import type { FoldedSlot } from '../../itemFoldState';
import type { Field, Lineage, Reading, Template } from '../../types';

/**
 * Install the source of the selected item candidate; keep other candidates latent.
 * @param field - Current array position and its bound template.
 * @param reading - Its next live kind restriction.
 * @param allocate - Instance and newly materialized child identities.
 * @param lineage - Writes responsible for this shape change.
 * @returns Whether a different candidate was installed and the Solve must be repeated.
 */
export function switchItemFold(
  field: Field,
  reading: Reading | undefined,
  allocate: () => number,
  lineage: Lineage,
): boolean {
  const template: Template & Pick<CompiledTemplate, 'itemFolds'> =
    field.template;
  if (!template.itemFolds) return false;
  const slot: FoldedSlot = field.slot;
  const fold = slot.itemFold;
  const key = reading?.isLive ? itemFoldKey(reading.types) : undefined;
  if (key === undefined || !template.itemFolds.includes(key)) {
    if (fold) delete fold.beforeWrite;
    return false;
  }
  if (!fold) {
    slot.itemFold = { key, retained: new Map() };
    return false;
  }
  if (fold.key === key) {
    delete fold.beforeWrite;
    return false;
  }
  const pending = fold.beforeWrite;
  fold.retained.set(
    fold.key,
    pending ?? {
      instance: slot.instance,
      raw: slot.raw,
      children: slot.children,
      itemCount: slot.itemCount,
      itemChildren: slot.itemChildren,
      objectSource: slot.objectSource,
    },
  );
  if (!pending) {
    const source = fold.retained.get(key);
    slot.raw = source?.raw;
    slot.children = source?.children ?? new Map();
    slot.itemCount = source?.itemCount;
    slot.itemChildren = source?.itemChildren;
    slot.objectSource = source?.objectSource;
    if (!source) createSlot(template, allocate, lineage, slot);
  }
  fold.retained.delete(key);
  fold.key = key;
  delete fold.beforeWrite;
  slot.instance = allocate();
  slot.lineage = new Map(lineage);
  return true;
}
