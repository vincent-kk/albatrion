import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { describe, expect, it } from 'vitest';

import { blueprint } from '../blueprint';

// filid:contract gate-evaluation-location
describe('BlueprintGate evaluation reads', () => {
  it('SETTLE-045 preserves one read list for a shared reference template', () => {
    const analysis = blueprint({
      type: 'object',
      $defs: {
        branch: {
          type: 'object',
          properties: {
            flag: { type: 'boolean' },
            child: { type: 'string', controls: { active: '../flag' } },
          },
        },
      },
      properties: {
        p: { $ref: '#/$defs/branch' },
        q: { $ref: '#/$defs/branch' },
      },
    });
    const [p, q] = analysis.root.childEntries;
    expect(p.node).toBe(q.node);
    expect(
      readRetiredObservation(p.node.childEntries[1].declarations[0].gates[0], 'evaluationReads'),
    ).toEqual([1]);
  });

  it('SETTLE-045 keeps finite recursive template reads independent of depth', () => {
    const analysis = blueprint({
      $defs: {
        loop: {
          type: 'object',
          properties: {
            flag: { type: 'boolean' },
            next: { $ref: '#/$defs/loop', controls: { active: '../flag' } },
          },
        },
      },
      $ref: '#/$defs/loop',
    });
    const first = analysis.root.childEntries[1];
    const second = first.node.childEntries[1];
    expect(analysis.nodes.length).toBeLessThan(10);
    expect(readRetiredObservation(first.declarations[0].gates[0], 'evaluationReads')).toEqual([1]);
    expect(readRetiredObservation(second.declarations[0].gates[0], 'evaluationReads')).toEqual([1]);
  });
});
