import type { CompiledTemplate } from '../../compileSchema/compiledTemplate';
import { itemFoldKey } from '../../compileSchema/itemFoldKey';
import { createSlot } from '../../createSlot';
import type { FoldedSlot } from '../../itemFoldState';
import type { Field, Lineage, Reading, Slot, Template } from '../../types';
import { retainNamedFoldSource } from './retainNamedFoldSource';

/**
 * Install the source of the selected item candidate; keep other candidates latent.
 * @param field - Current array position and its bound template.
 * @param reading - Its next live kind restriction.
 * @param allocate - Instance and newly materialized child identities.
 * @param lineage - Writes responsible for this shape change.
 * @param suppliedFolds - Step provenance identifying inputs to transfer to the selected fold.
 * @returns Whether a different candidate was installed and the Solve must be repeated.
 */
export function switchItemFold(
  field: Field,
  reading: Reading | undefined,
  allocate: () => number,
  lineage: Lineage,
  suppliedFolds: WeakSet<Slot>,
): boolean {
  const template: Template & Pick<CompiledTemplate, 'itemFolds'> =
    field.template;
  if (!template.itemFolds) return false;
  const slot: FoldedSlot = field.slot;
  const fold = slot.itemFold;
  const isSupplied = suppliedFolds.delete(slot);
  const key = reading?.isLive ? itemFoldKey(reading.types) : undefined;
  if (key === undefined || !template.itemFolds.includes(key)) return false;
  if (!fold) {
    slot.itemFold = { key, retained: new Map() };
    return false;
  }
  if (fold.key === key) return false;
  if (isSupplied) {
    const retained = retainNamedFoldSource(slot, fold.key);
    if (retained) fold.retained.set(fold.key, retained);
  } else {
    fold.retained.set(fold.key, {
      instance: slot.instance,
      raw: slot.raw,
      children: slot.children,
      itemCount: slot.itemCount,
      itemChildren: slot.itemChildren,
      objectSource: slot.objectSource,
    });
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
  slot.instance = allocate();
  slot.lineage = new Map(lineage);
  return true;
}
