import { describe, expect, it } from 'vitest';

import { blueprint } from '../compile';

// filid:contract gate-evaluation-location
describe('expression reads of a gate', () => {
  it('SETTLE-045 compiles one expression for a shared reference template', () => {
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
    expect(p.node.childEntries[1].declarations[0].gates).toHaveLength(1);
    expect(
      analysis.expressions.map(({ dependencies }) => dependencies),
    ).toEqual([['../flag']]);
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
    expect(second.name).toBe('next');
    // The root and the template every deeper level reuses.
    expect(
      analysis.expressions.map(({ dependencies }) => dependencies),
    ).toEqual([['../flag'], ['../flag']]);
  });
});
