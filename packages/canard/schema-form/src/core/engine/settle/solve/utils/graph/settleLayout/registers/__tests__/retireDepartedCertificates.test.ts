import { describe, expect, it } from 'vitest';

import { StoreOverlay } from '../../../../../../utils/sources/StoreOverlay';
import type { HeldComponent } from '../heldComponent';
import type { ComponentRelation } from '../readComponentTopology';
import { retireDepartedCertificates } from '../retireDepartedCertificates';

describe('retireDepartedCertificates', () => {
  const rules = [
    { key: 'writer', declaration: { id: 0 } },
    { key: 'reader', declaration: { id: 1 } },
  ];
  const relation: ComponentRelation = {
    occurrences: { rule: (ordinal) => rules[ordinal] },
    readerIds: [0, 1],
    edges: [[], []],
    components: [[0], [1]],
  };
  const held: HeldComponent = { cells: [], hasStableScalars: true };

  it('withdraws the completed reader when its predecessor set changes', () => {
    const completed = new StoreOverlay(new Map([[0, held], [1, held]]));
    retireDepartedCertificates(relation, { ...relation, edges: [[], [0]] }, completed);
    expect(completed.get(1)).toBeUndefined();
    expect(completed.get(0)).toBe(held);
  });

  it('withdraws a certificate when a new binding recycles its representative', () => {
    const completed = new StoreOverlay(new Map([[0, held], [1, held]]));
    const moved = {
      ...relation,
      occurrences: { rule: (ordinal: number) =>
        ordinal === 0 ? { ...rules[ordinal], key: 'replacement' } : rules[ordinal] },
    };
    retireDepartedCertificates(relation, moved, completed);
    expect(completed.get(0)).toBeUndefined();
    expect(completed.get(1)).toBe(held);
  });
});
