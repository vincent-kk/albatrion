import { afterEach, expect, it, vi } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';

afterEach(() => vi.restoreAllMocks());

it('updates existing required flags when branch required identities differ', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { shared: { type: 'string' } },
      required: kind ? ['shared'] : [],
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  const shared = root.__childrenByName__!.shared;
  expect(shared.isRequired).toBe(false);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__childrenByName__!.shared).toBe(shared);
  expect(shared.isRequired).toBe(true);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(shared.isRequired).toBe(false);
});

it('sets required on newly entering children when the required array is retained', () => {
  const { root } = createTestTree({
    type: 'object',
    required: ['a', 'b'],
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { [kind ? 'b' : 'a']: { type: 'string' } },
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  expect(root.__childrenByName__!.a.isRequired).toBe(true);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__childrenByName__!.b.isRequired).toBe(true);
});
