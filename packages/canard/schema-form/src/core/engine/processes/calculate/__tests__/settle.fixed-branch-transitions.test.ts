import { describe, expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { createFixedBranchSchema } from './fixtures/createFixedBranchSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';

describe('fixed-width branch transitions publish five children and stay stable, checked against the reference', () => {

  it('full evaluation preserves the fixed branch transition and repeated references', () => {
    const schema = createFixedBranchSchema(5);
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
      expect(root.__outputValue__).toEqual({
        common: 'shared',
        kind: 'kind_0',
        payload_0_a: 'a_0',
        payload_0_b: 0,
        payload_0_c: true,
      });
      writeSettlementFixture(
        root.__childrenByName__!.kind,
        'kind_4',
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      const value = root.__outputValue__;
      expect(root.__outputValue__).toBe(value);
      expect(value).toEqual({
        common: 'shared',
        kind: 'kind_4',
        payload_4_a: 'a_4',
        payload_4_b: 4,
        payload_4_c: true,
      });
      expect(root.runtime.diagnostics.status).toBe('stable');
    });
  });

  // The oneOf-80 form (242 fields) is reduced to five branches; its last branch kind_4 takes the place of kind_79.
  it.each([
    'publishes a membership-changing oneOf-80 selection without enumerating the private view',
    'does not sort noninteger entering required candidates in the oneOf-80 write',
  ])('%s', () => {
    const schema = createFixedBranchSchema(5);
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
      const kind = root.__childrenByName__!.kind;
      for (const value of ['kind_4', 'kind_0', 'kind_4'])
        writeSettlementFixture(
          kind,
          value,
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        );
      expect(root.__outputValue__).toMatchObject({
        kind: 'kind_4',
        payload_4_a: 'a_4',
      });
      expect(root.__childrenByName__!.kind).toBe(kind);
    });
  });
});
