import { itemFoldKey } from '../../../../__tests__/step-reference/compileSchema/itemFoldKey';
import type { FoldedSlot } from '../../../../__tests__/step-reference/itemFoldState';
import type { Field, State } from '../../../../__tests__/step-reference/types';
import type { BlueprintNode } from '../../../../blueprint';
import { getItemEntries } from '../../../../blueprint';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { readTemplateTypes } from '../../utils/selection/readTemplateTypes';
import { isBoundReferencePlace } from './isBoundReferencePlace';
import { readReferenceSource } from './readReferenceSource';

/** One possible template and stable slot at a shared reference address. */
interface CandidateBinding {
  /** Engine template for this object, array or item-fold shape. */
  readonly template: BlueprintNode;
  /** Stable binding within that alternative. */
  readonly slot: string;
  /** Owning candidate slot, absent for the root. */
  readonly parentSlot?: string;
}

/**
 * Match reference storage to the adapter's current stable slots.
 * @param input - Host blueprint and slot address mapping
 * @param state - Reference raw store and previous liveness, after the caller operation
 * @param fields - Reference field occurrences in parent-first order
 * @returns Pure installed sources and the corresponding source for every reference storage slot
 */
export const bindReferenceSources = (
  input: SolveInput,
  state: State,
  fields: readonly Field[],
): {
  sources: ReadonlyMap<string, FieldSource>;
  byReferenceSlot: ReadonlyMap<number, FieldSource>;
} => {
  const sources = new Map<string, FieldSource>();
  const byReferenceSlot = new Map<number, FieldSource>();
  const bindings = new Map<number, CandidateBinding[]>();
  for (const field of fields) {
    if (!isBoundReferencePlace(field)) continue;
    const parent = field.parent && byReferenceSlot.get(field.parent.slot.id);
    const owners = field.parent && bindings.get(field.parent.slot.id);
    const reading = state.committed.get(field.path);
    const name = field.itemIndex ?? field.name;
    const path = parent ? [...parent.path, name] : [];
    const candidates: CandidateBinding[] = owners
      ? owners.flatMap(({ template: owner, slot: parentSlot }) => {
          owner.materializeChildren?.();
          return (
            field.itemIndex === undefined
              ? owner.childEntries.filter((entry) => entry.name === name)
              : getItemEntries(owner, field.itemIndex)
          ).map(({ node: template }) => ({
            template,
            parentSlot,
            slot: input.resolveSourceSlot(path, template.id, parentSlot),
          }));
        })
      : [
          {
            template: input.blueprint.root,
            slot: input.resolveSourceSlot(path, input.blueprint.root.id),
          },
        ];
    const fold = (field.slot as FoldedSlot).itemFold;
    const raw = field.slot.raw;
    const kind = Array.isArray(raw)
      ? 'array'
      : raw === null
        ? 'null'
        : typeof raw;
    const selected =
      candidates.find(
        ({ template }) =>
          fold && itemFoldKey(readTemplateTypes(template)) === fold.key,
      ) ??
      candidates.find(({ template }) =>
        reading?.types.every((type) =>
          readTemplateTypes(template).some(
            (kind) =>
              kind === type || (kind === 'number' && type === 'integer'),
          ),
        ),
      ) ??
      candidates.find(({ template }) =>
        readTemplateTypes(template).some(
          (type) => type === kind || (type === 'integer' && kind === 'number'),
        ),
      ) ??
      candidates[0];
    if (!selected)
      throw new Error('Blueprint has no binding for ' + field.path);
    const { template, slot, parentSlot } = selected;
    const occurrenceParent =
      parent && parentSlot !== undefined
        ? {
            ...parent,
            slot: parentSlot,
            instance: parentSlot === parent.slot ? parent.instance : undefined,
          }
        : undefined;
    const source = readReferenceSource(
      field,
      template,
      path,
      slot,
      occurrenceParent,
    );
    const owned: FieldSource = fold
      ? { ...source, isCurrentItemFold: true }
      : field.itemIndex !== undefined && candidates.length > 1
        ? { ...source, unboundItem: true }
        : source;
    bindings.set(field.slot.id, candidates);
    byReferenceSlot.set(field.slot.id, owned);
    sources.set(slot, owned);
    for (const candidate of candidates) {
      const key = itemFoldKey(readTemplateTypes(candidate.template));
      const retained = fold?.retained.get(key);
      if (!retained || candidate.slot === slot) continue;
      const retainedSource = readReferenceSource(
        { ...field, slot: { ...field.slot, ...retained } },
        candidate.template,
        path,
        candidate.slot,
        occurrenceParent,
        true,
      );
      sources.set(candidate.slot, { ...retainedSource, instance: undefined });
    }
  }
  return { sources, byReferenceSlot };
};
