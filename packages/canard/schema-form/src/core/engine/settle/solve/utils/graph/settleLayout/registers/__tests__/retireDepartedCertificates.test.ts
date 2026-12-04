import { describe, expect, it } from 'vitest';

import { StoreOverlay } from '../../../../../../utils/sources/StoreOverlay';
import type { HeldComponent } from '../heldComponent';
import type { ComponentRelation } from '../readComponentTopology';
import { retireDepartedCertificates } from '../retireDepartedCertificates';

describe('retireDepartedCertificates', () => {
  const relation: ComponentRelation = {
    equations: [
      { rule: { key: 'writer', declaration: { id: 0 } } },
      { rule: { key: 'reader', declaration: { id: 1 } } },
    ],
    edges: [[], []],
    components: [[0], [1]],
  };
  const held: HeldComponent = { cells: [], hasStableScalars: true };

  it('withdraws the completed reader when its predecessor set changes', () => {
    const completed = new StoreOverlay(new Map([['writer', held], ['reader', held]]));
    retireDepartedCertificates(relation, { ...relation, edges: [[], [0]] }, completed);
    expect(completed.get('reader')).toBeUndefined();
    expect(completed.get('writer')).toBe(held);
  });
});
