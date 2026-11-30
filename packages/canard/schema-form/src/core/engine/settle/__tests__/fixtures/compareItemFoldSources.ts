import { expect } from 'vitest';

import { itemFoldKey } from '../../../__tests__/step-reference/compileSchema/itemFoldKey';
import type { FoldedSlot } from '../../../__tests__/step-reference/itemFoldState';
import { keptSource } from '../../../__tests__/step-reference/keptSource';
import type { Field } from '../../../__tests__/step-reference/types';
import { getItemEntries } from '../../../blueprint';
import type { SettlementState } from '../../types/settlementState';
import { readInstalledSource } from '../../utils/sources/readInstalledSource';
import { sourceSlot } from '../../utils/sources/sourceSlot';

/**
 * Compare current and retained sources at each addressed array position by its independent kind keys.
 * @param state - Mounted engine after its own operation.
 * @param fields - Independently interpreted reference occurrences in parent-first order.
 * @returns Printed addresses whose item sources were already compared.
 */
export function compareItemFoldSources(
  state: SettlementState,
  fields: readonly Field[],
): ReadonlySet<string> {
  const compared = new Set<string>();
  const bindings = new Map<number, string>();
  for (const field of fields) {
    const parentSlot = field.parent && bindings.get(field.parent.slot.id);
    if (!field.parent) {
      bindings.set(field.slot.id, '');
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
    const host = state.blueprint.nodes[parent.template];
    if (!host) continue;
    const slot: FoldedSlot = field.slot;
    const fold = slot.itemFold;
    const entries = getItemEntries(host, index);
    const path = [...parent.path, index];
    if (!fold) {
      if (entries.length === 1)
        bindings.set(slot.id, sourceSlot(path, entries[0].node.id, parentSlot));
      continue;
    }
    const actual = new Map<string, unknown>();
    const current: string[] = [];
    for (const { node } of entries) {
      const types = node.schemaType;
      const key = itemFoldKey(
        types === undefined ? [] : typeof types === 'string' ? [types] : types,
      );
      const binding = sourceSlot(path, node.id, parentSlot);
      const source = state.sources.get(binding);
      if (source?.isCurrentItemFold) current.push(key);
      if (key === fold.key) bindings.set(slot.id, binding);
      actual.set(
        key,
        source &&
          readInstalledSource(state.sources, state.baseline, node, source),
      );
    }
    const expected = new Map(
      [...fold.retained].map(([key, retained]) => [
        key,
        keptSource({ ...slot, ...retained }, true),
      ]),
    );
    expected.set(fold.key, keptSource(slot, true));
    expect(current, field.path + ' current item fold').toEqual([fold.key]);
    for (const key of new Set([...actual.keys(), ...expected.keys()]))
      expect(
        actual.get(key),
        field.path + ' source for item fold ' + key,
      ).toEqual(expected.get(key));
    compared.add(field.path);
  }
  return compared;
}
