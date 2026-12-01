import { expect, it } from 'vitest';

import type { BlueprintGate } from '../../../blueprint';
import { readGateHost } from '../utils/selection/readGateHost';

it('names the gate and target when its relative edges outlast the frame chain', () => {
  const gate: BlueprintGate = {
    kind: 'active',
    condition: './on',
    schemaPath: '#/allOf/0/controls/active',
    hostEdges: ['property', 'property'],
    evaluationReads: [0],
  };
  const root = { pointer: '' };
  const parent = { pointer: '/group', parent: root };
  const target = { pointer: '/group/value', parent };
  expect(readGateHost(gate, target)).toBe(root.pointer);
  expect(() => readGateHost(gate, { ...target, parent: root })).toThrow(
    'Gate #/allOf/0/controls/active cannot reach its host from /group/value',
  );
});
