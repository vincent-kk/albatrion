import { expect } from 'vitest';

import { itemFoldKey } from '../../../__tests__/step-reference/compileSchema/itemFoldKey';
import type { FoldedSlot } from '../../../__tests__/step-reference/itemFoldState';
import { keptSource } from '../../../__tests__/step-reference/keptSource';
import { listFields } from '../../../__tests__/step-reference/listFields';
import type { Field } from '../../../__tests__/step-reference/types';
import type { SettlementState } from '../../types/settlementState';
import type { FieldSource } from '../../types/sourceState';
import { itemPositionKey } from '../../utils/sources/itemPositionKey';
import { readInstalledSource } from '../../utils/sources/readInstalledSource';
import { readStorageTemplates } from '../../utils/sources/readStorageTemplates';
import { sourceSlot } from '../../utils/sources/sourceSlot';

/**
 * Compare current and retained sources at each addressed array position by its independent kind keys.
 * @param state - Mounted engine after its own operation.
 * @param fields - Independently interpreted reference occurrences in parent-first order.
 * @param rootSlot - Start at the mount root or at a retained item's binding.
 * @param prefix - Address of an enclosing retained fold, for nested assertions.
 * @returns Printed addresses whose item sources were already compared.
 */
export function compareItemFoldSources(
  state: SettlementState,
  fields: readonly Field[],
  rootSlot = '',
  prefix = '',
): ReadonlySet<string> {
  const compared = new Set<string>();
  const byPosition = new Map<string, FieldSource[]>();
  for (const source of state.sources.values()) {
    const index = source.path.at(-1);
    if (typeof index !== 'number' || source.parentSlot === undefined) continue;
    const key = itemPositionKey(source.parentSlot, index);
    const group = byPosition.get(key);
    if (group) group.push(source);
    else byPosition.set(key, [source]);
  }
  const bindings = new Map<number, string>();
  for (const field of fields) {
    const parentSlot = field.parent && bindings.get(field.parent.slot.id);
    if (!field.parent) {
      bindings.set(field.slot.id, rootSlot);
      continue;
    }
    if (parentSlot === undefined) continue;
    const parent = state.sources.get(parentSlot);
    if (!parent) continue;
    const index = field.itemIndex;
    if (index === undefined) {
      bindings.set(
        field.slot.id,
        sourceSlot([...parent.path, field.name], parent.template, parentSlot),
      );
      continue;
    }
    const slot: FoldedSlot = field.slot;
    const fold = slot.itemFold;
    const candidates = byPosition.get(itemPositionKey(parentSlot, index)) ?? [];
    const address = prefix + field.path;
    if (!fold) {
      expect(
        candidates.filter(({ isCurrentItemFold }) => isCurrentItemFold),
        address + ' current item fold without a reference fold',
      ).toEqual([]);
      const pending =
        candidates.length === 1
          ? candidates[0]
          : candidates.find(({ unboundItem }) => unboundItem);
      if (pending) bindings.set(slot.id, pending.slot);
      continue;
    }
    const actual = new Map<string, unknown>();
    const current: string[] = [];
    const candidateSlots = new Map<string, string>();
    for (const source of candidates) {
      const node = state.blueprint.nodes[source.template];
      const types = node.schemaType;
      const key = itemFoldKey(
        types === undefined ? [] : typeof types === 'string' ? [types] : types,
      );
      const binding = source.slot;
      expect(
        candidateSlots.get(key),
        address + ' second source for item fold ' + key,
      ).toBeUndefined();
      candidateSlots.set(key, binding);
      if (source.isCurrentItemFold) current.push(key);
      if (key === fold.key) bindings.set(slot.id, binding);
      actual.set(
        key,
        readInstalledSource(
          state.sources,
          node,
          source,
          readStorageTemplates(state.blueprint.root, source.path),
        ),
      );
    }
    const expected = new Map(
      [...fold.retained].map(([key, retained]) => [
        key,
        keptSource({ ...slot, ...retained }, true),
      ]),
    );
    expected.set(fold.key, keptSource(slot, true));
    expect(current, address + ' current item fold').toEqual([fold.key]);
    for (const key of new Set([...actual.keys(), ...expected.keys()]))
      expect(actual.get(key), address + ' source for item fold ' + key).toEqual(
        expected.get(key),
      );
    for (const [key, retained] of fold.retained) {
      const binding = candidateSlots.get(key);
      if (binding !== undefined)
        compareItemFoldSources(
          state,
          listFields(field.template, { ...slot, ...retained }),
          binding,
          address + ' (' + key + ')',
        );
    }
    compared.add(field.path);
  }
  return compared;
}
