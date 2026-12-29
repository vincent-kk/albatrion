import { expect, it } from 'vitest';

import { blueprint } from '../../compile';
import { describeGate } from '../../../../structures/blueprint';

it('keeps recursive fields gate lists linear in the depth of the target', () => {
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
    const gates = entry.declarations[0].gates;
    expect(gates, `depth ${depth}`).toHaveLength(depth);
    const earlier: string[] = [];
    for (const gate of gates) {
      for (const clause of gate.appliesWhen ?? [])
        expect(earlier, `depth ${depth}`).not.toContain(
          JSON.stringify(describeGate(clause)),
        );
      expect(gate).not.toHaveProperty('appliesWhen');
      earlier.push(JSON.stringify(describeGate(gate)));
    }
    node = entry.node;
  }
});
