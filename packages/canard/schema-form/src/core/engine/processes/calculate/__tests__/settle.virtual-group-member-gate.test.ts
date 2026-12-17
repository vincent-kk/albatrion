import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { compareSettlementOutputs } from './fixtures/compareSettlementOutputs';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** A gated virtual group whose first member carries its own `active` gate. */
const SCHEMA = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean' },
    flag: { type: 'boolean' },
    startDate: { type: 'string', controls: { active: '../flag' } },
    endDate: { type: 'string' },
  },
  options: {
    virtual: {
      period: {
        fields: ['startDate', 'endDate'],
        controls: { active: '../enabled' },
      },
    },
  },
} satisfies AuthoredSchema;

describe('a member field keeps its own gate when its virtual group exits', () => {
  it('42C-02 follows the member gate after the group exits, as the reference does', () => {
    runOnStepReference(
      SCHEMA,
      () => {
        const root = nodeFromJSONSchema({
          jsonSchema: SCHEMA,
          defaultValue: {
            enabled: true,
            flag: true,
            startDate: 'a',
            endDate: 'b',
          },
        });
        root.resetSubtree();
        expect(root.find('/period')).not.toBeNull();
        root.find('/enabled')!.setValue(false);
        expect(root.find('/period')).toBeNull();
        root.find('/flag')!.setValue(false);
        root.find('/flag')!.setValue(true);
      },
      { compare: compareSettlementOutputs },
    );
  });
});
