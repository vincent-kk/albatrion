import { vi } from 'vitest';

import { compareDefault } from './compareDefault';
import { compareInjects } from './compareInjects';
import { comparisonStats } from './comparisonStats';
import { noteDefaultFeatures } from './noteDefaultFeatures';
import { referenceCharges } from './referenceCharges';

vi.mock(
  import('../../../../__tests__/step-reference/reactionCharge'),
  async (original) => {
    const { reactionCharge } = await original();
    return {
      reactionCharge: (...input: Parameters<typeof reactionCharge>) => {
        const charge = reactionCharge(...input);
        const { instance, declaration } = charge.member;
        referenceCharges.attempts?.add(`${instance}:${declaration}`);
        return charge;
      },
    };
  },
);

vi.mock(
  import('../../../../__tests__/step-reference/settleInput'),
  async (original) => {
    const { settleInput } = await original();
    return {
      settleInput: (...input: Parameters<typeof settleInput>) => {
        comparisonStats.operations++;
        const operation = input[2];
        if ('kind' in operation && operation.kind === 'load')
          comparisonStats.loads++;
        return settleInput(...input);
      },
    };
  },
);

// Vitest interposes at the two pure reaction boundaries of the test-only interpreter.
vi.mock(
  import('../../../../__tests__/step-reference/settleInput/chooseNextDefault'),
  async (original) => {
    const { chooseNextDefault } = await original();
    return {
      chooseNextDefault: (...input: Parameters<typeof chooseNextDefault>) => {
        const expected = chooseNextDefault(...input);
        compareDefault(input, expected);
        comparisonStats.defaultDecisions++;
        noteDefaultFeatures(input, expected);
        return expected;
      },
    };
  },
);

vi.mock(
  import('../../../../__tests__/step-reference/inject'),
  async (original) => {
    const { inject } = await original();
    return {
      inject: (...input: Parameters<typeof inject>) =>
        compareInjects(inject, input),
    };
  },
);
