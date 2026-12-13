import { describe, expect, it } from 'vitest';

import type { ComponentRelation } from '../readComponentTopology';
import { readChangedRegisterReaders } from '../readChangedRegisterReaders';

describe('readChangedRegisterReaders', () => {
  const rules = [
    { key: 'writer', declaration: { id: 0 } },
    { key: 'reader', declaration: { id: 1 } },
  ];
  const relation: ComponentRelation = {
    occurrences: { rule: (ordinal) => rules[ordinal] },
    readerIds: [0, 1],
    readerRows: [0, 1],
    edges: [[], []],
    components: [[0], [1]],
  };
  it('withdraws the completed reader when its predecessor set changes', () => {
    expect([...readChangedRegisterReaders(relation, { ...relation, edges: [[], [0]] })])
      .toEqual([1]);
  });

  it('withdraws a certificate when a new binding recycles its representative', () => {
    const moved = {
      ...relation,
      occurrences: { rule: (ordinal: number) =>
        ordinal === 0 ? { ...rules[ordinal], key: 'replacement' } : rules[ordinal] },
    };
    expect([...readChangedRegisterReaders(relation, moved)]).toEqual([0]);
  });
});
