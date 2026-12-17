import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** Ten branches with one independently gated payload each. */
const BRANCHES: BlueprintSchema = {
  type: 'object',
  properties: { kind: { type: 'number' } },
  oneOf: Array.from({ length: 10 }, (_, index) => ({
    controls: { active: `./kind === ${index}` },
    properties: {
      [`payload_${index}`]: { type: 'string', default: `value_${index}` },
    },
  })),
};

/** Three branches declaring `p` with different kinds, selected through a chain of gated defaults. */
const CHAINED: BlueprintSchema = {
  type: 'object',
  properties: {
    s: { type: 'number' },
    x1: { type: 'number', default: 1, controls: { active: '../s === 1' } },
    x2: { type: 'number', default: 1, controls: { active: '../x1 === 1' } },
    x3: { type: 'number', default: 1, controls: { active: '../x2 === 1' } },
  },
  oneOf: [
    {
      controls: { active: './s === 0 || ./x3 === 1' },
      properties: { p: { type: 'string' } },
    },
    {
      controls: { active: './s === 1 && ./x1 === undefined' },
      properties: { p: { type: 'number' } },
    },
    {
      controls: { active: './s === 1 && ./x1 === 1 && ./x3 === undefined' },
      properties: { p: { type: 'boolean' } },
    },
  ],
};

describe('branch-switch constant-factor regression records', () => {
  it('keeps the pending-exit path count while two exits wait at one path', () => {
    runOnStepReference(CHAINED, () => {
      const { root } = createTestTree(CHAINED);
      settleFieldNodeMount(root, { s: 0, p: 'keep' }, WriteOption.Overwrite);
      const original = root.__childrenByName__!.p;
      writeSettlementFixture(
        root.__childrenByName__!.s,
        1,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(root.__childrenByName__!.p).toBe(original);
      expect(original.__value__).toBe('keep');
    });
  });

  it('encodes no unrelated inactive path while the outgoing branch is pending', () => {
    runOnStepReference(BRANCHES, () => {
      const { root } = createTestTree(BRANCHES);
      settleFieldNodeMount(root, { kind: 0 }, WriteOption.Overwrite);
      writeSettlementFixture(
        root.__childrenByName__!.kind,
        9,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      expect(root.__value__).toEqual({ kind: 9, payload_9: 'value_9' });
    });
  });
});
