import { expect, it } from 'vitest';

import { describeGate } from '../../../../structures/blueprint';
import { blueprint } from '../../compile';

it('keeps what a parent asks of a child with controls.fields to that child, however deep a definition comes back', () => {
  const schema = {
    $ref: '#/$defs/node',
    $defs: {
      node: {
        type: 'object',
        properties: { next: { $ref: '#/$defs/node' } },
        controls: {
          fields: [{ targets: ['next'], controls: { active: '@.on' } }],
        },
      },
    },
  };
  let node = blueprint(schema).root;
  for (let depth = 1; depth <= 8; depth++) {
    node.materializeChildren?.();
    const entry = node.childEntries[0];
    const { gates } = entry.declarations[0];
    expect(gates.map(describeGate), `depth ${depth}`).toEqual([
      expect.objectContaining({ kind: 'active' }),
    ]);
    expect(gates[0].hostEdges, `depth ${depth}`).toHaveLength(1);
    expect(gates[0]).not.toHaveProperty('appliesWhen');
    node = entry.node;
  }
});
